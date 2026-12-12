# What the AI got wrong, and how it was fixed

I built this with an AI assistant (Claude), as the assessment allows. These are the real mistakes and wrong assumptions found while building and testing, and what changed because of them.

| # | What went wrong | How it was found | Fix |
|---|---|---|---|
| 1 | The first version set `temperature: 0` on Claude Sonnet 5.5. Newer Claude models don't support temperature. | Reading the n8n Anthropic node source, which notes temperature is ignored on Sonnet 5+ | Removed the setting; consistency comes from the schema and clear prompts instead |
| 2 | A "Write Output File" node saved the JSON to disk. n8n Cloud limits disk access. | The portal got **HTTP 500** on n8n Cloud | Removed the disk write; the JSON file is produced by "Convert to JSON File" and downloaded from the execution; Google Sheets is the store |
| 3 | The portal sends JSON as `text/plain` (to avoid a browser CORS preflight), but Normalize Input expected parsed JSON, so the message was empty. | Same 500; reproduced by running the old node code on a portal-style request | Normalize Input now parses a text body back into JSON |
| 4 | "Respond to Webhook" was placed last, so any failure in a later branch blocked the reply. Moving it first in the connection list didn't help: n8n's v1 execution order runs branches by **canvas position** (top first). | Checking n8n's execution order rules | Moved the node to the top of the canvas; side outputs (Sheets, file, queues) continue on error |
| 5 | An n8n Form Trigger was added next to the webhook. n8n doesn't allow a Respond to Webhook node in a workflow started by a form. | Error when submitting the n8n form | Removed the Form Trigger; the support portal is the web form |
| 6 | Escalation reasons showed raw regex text, e.g. `down for (all|everyone)`. | Reading test output | Show the actual words matched in the message |
| 7 | Gmail replies included the quoted earlier email, so the model read old text twice and pulled the sender's own address in as an "identifier". | A real Gmail test on Webhook.site | Strip quoted replies ("On … wrote:", "Original Message", `>` lines) and `Re:`/`Fwd:` prefixes before the AI step |
| 8 | The subject cleanup only worked in one order (`[ArcVault] Fwd:` kept "Fwd:"). | Unit test on several subjects | One pattern that removes the tags in any order |
| 9 | The AI proposed a "second opinion" step (a stronger model re-checks low-confidence messages). It added cost and complexity the brief didn't ask for. | My review against the brief ("don't over-engineer") | Reverted: below 0.70 goes straight to a person |
| 10 | The chat first called Claude through a browser-stored key, then via a `.env` file. Browsers can't read `.env`. | Testing the static page | Key in a git-ignored `portal/config.js`; documented as demo-only |
| 11 | Model output could break the pipeline: an API outage or bad JSON stopped the run and **lost the request**; confidence `85` would be read as 100%; the model could return an invoice number not in the message. | Edge-case review | AI failures and empty emails go to Human Review; confidence is normalised; identifiers not found in the message are removed and listed |
| 12 | A test file named `email.py` shadowed Python's built-in `email` module, so the local test server crashed. | Test server failing to start | Renamed the file |
| 13 | The new email check looked only at `source = "Support Portal"`, so it also rejected manual sample #3, which has that source but no email. | Running the 5 samples in n8n | Check the email only for requests that arrive through the webhook |
| 14 | All queue requests went to Webhook.site at the same moment, so the free plan answered **429 Too Many Requests**. | A manual run of 9 samples | Queue nodes send one request per second (batching) and retry 3 times |
| 15 | Outage and security escalation relied on keywords in the customer's own text, which miss typos ("outtage"), other wording ("nobody can log in") and negation ("no outage"). | Design review: user input can't be trusted to be spelled right | Claude now returns `outage_signal` and `security_signal`; code escalates on those. Keywords stay only as a backup that can add a review |
| 16 | Fixed rules can't cover every situation that needs a person (legal threats, cancellations, privacy requests). | Design review | Added a general `needs_human_review` flag with examples and a reason; it can only add a review, and its rate should be measured to avoid flooding the queue |

**Also worth saying honestly:** screenshots made during development used mock data, and the "Example Rows" tab in the Google Sheet shows *expected* results, not real runs. The submitted output file comes from a real run.
