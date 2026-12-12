<img src="portal/assets/arcvault-icon-512.png" alt="ArcVault icon" width="96" align="right">

# ArcVault AI Intake & Triage

An n8n workflow that reads inbound customer requests, uses Claude to classify and enrich them, routes each one to the right team queue, and flags risky or unclear requests for human review.

Built for the Valsoft AI Engineer technical assessment. ArcVault is a fictional company, and all data is synthetic.

## Results of the final run

**Demo video:** [Loom walkthrough](https://www.loom.com/share/609a8e877edf4feaab9a752201c7b7fd) | **Output records:** [Google Sheet](https://docs.google.com/spreadsheets/d/1acxaAG1nluqyfnNJbgZJPrVFDY7cHcGHzofObhen-9w/edit?usp=sharing) (All Requests + Escalations tabs) | [JSON files on Google Drive](https://drive.google.com/drive/folders/10cHgOJFcqM0QqgqYCE2NdxUYVp-bMpIT?usp=sharing) | merged in [`output/arcvault_triage_output.json`](output/arcvault_triage_output.json)

All five samples from the brief were processed end to end, each through a different channel (#1 by email, #2 from the support portal, #3 to #5 in the manual run), plus five edge cases.

| Brief sample | Request ID | Category | Priority | Confidence | Queue | Escalation reasons |
|---|---|---|---|---|---|---|
| #1 (email) | `EMAIL-1a269c886c53d86b` | Bug Report | Medium | 0.72 | Engineering |  |
| #2 (portal) | `PORTAL-MXK9XXJ6` | Feature Request | Low | 0.96 | Product |  |
| #3 | `REQ-003` | Billing Issue | Medium | 0.97 | Billing |  |
| #4 | `REQ-004` | Technical Question | Medium | 0.85 | Technical Support |  |
| #5 | `REQ-005` | Incident/Outage | High | 0.93 | Human Review (Escalation) | Classified as Incident/Outage; AI detected a possible outage; Outage keyword matched: "multiple users"; Wide impact: multiple_users |
| edge case | `REQ-006` | Incident/Outage | High | 0.5 | Human Review (Escalation) | Low confidence (0.50 < 0.7); Classified as Incident/Outage; AI detected a possible security problem; Possible security incident |
| edge case | `REQ-007` | Billing Issue | Medium | 0.97 | Human Review (Escalation) | Billing error > $500 ($4800) |
| edge case | `REQ-008` | Bug Report | Medium | 0.2 | Human Review (Escalation) | Low confidence (0.20 < 0.7) |
| edge case | `REQ-009` | Bug Report | Medium | 0.72 | Engineering |  |
| edge case | `REQ-010` | Incident/Outage | High | 0.93 | Human Review (Escalation) | Classified as Incident/Outage; AI detected a possible outage; Wide impact: multiple_users |

## Start here

| Document | What it covers |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System design, routing, escalation, production scale, Phase 2 |
| [docs/PROMPTS.md](docs/PROMPTS.md) | Every prompt (full text) and why it is built that way |
| [docs/AI_FIXES.md](docs/AI_FIXES.md) | What the AI got wrong while building, and the fixes |

## What's in this repo

| Path | What it is |
|---|---|
| `workflow/ArcVault_Triage_Workflow.json` | The n8n workflow. Import this into n8n. |
| `workflow/prompts/` | The JSON schemas for the two Claude steps, and the chat's tool definitions. The prompt text is in `docs/PROMPTS.md`. |
| `workflow/code-nodes/` | The JavaScript inside each Code node, as plain files for easy reading. |
| `output/` | `arcvault_triage_output.json`: the 10 records of the final run, merged from the three runs in `output/runs/` (Gmail, portal, manual). |
| `docs/` | Architecture write-up, prompt documentation, and what the AI got wrong. |
| `portal/index.html` | A mock ArcVault support portal that sends requests to the workflow, shows the result, and has a support guide chat. |

## How it works

```
Gmail  ─┐
Webhook ─┤                                                        ┌─ Engineering
Portal ─┼─► Normalize ─► Claude: Classify ─► Claude: Enrich ─► Route & ─► Switch ─┼─ Engineering On-Call
Manual ─┘    Input        (category,          (entities,       Escalate          ├─ Billing
(5 samples)               priority,            urgency,        (code)            ├─ Product
                          confidence)          summary)                          ├─ Technical Support
                                                                    │            ├─ General Triage
                                                                    │            └─ Human Review (Escalation)
                                                                    ├─► JSON output file
                                                                    ├─► Google Sheets (All Requests + Escalations tabs)
                                                                    └─► Webhook response (portal)

```

1. **Ingestion.** Three triggers: Gmail (emails with `[ArcVault]` in the subject), a webhook (used by the support portal and any API caller), and a manual run of the 5 sample messages. All of them feed one "Normalize Input" step, so the rest of the flow sees the same shape. (There is no n8n Form Trigger: n8n doesn't allow a Respond to Webhook node in a workflow started by a form, and the portal already is the web form.)
2. **Classification.** Claude returns category, priority, confidence (0–1) and a short reason. A Structured Output Parser enforces the schema.
3. **Enrichment.** Claude extracts the core issue, identifiers (accounts, invoices, error codes), urgency, affected scope, any disputed billing amount, and a 2–3 sentence summary for the receiving team.
4. **Routing.** Plain code maps category to queue, so routing is predictable and easy to change:

   | Category | Queue |
   |---|---|
   | Bug Report | Engineering |
   | Incident/Outage | Engineering On-Call |
   | Feature Request | Product |
   | Billing Issue | Billing |
   | Technical Question | Technical Support |
   | Anything else | General Triage |

5. **Escalation.** A request goes to **Human Review** instead if any of these is true:
   - confidence is below 0.70
   - it is classified as Incident/Outage, or mentions outage words ("outage", "all users", "multiple users", "is down")
   - the affected scope is multiple users or all users
   - it is a billing issue with an error larger than $500
   - it mentions security words ("breach", "unauthorized access", "data leak", "hacked", "compromised")
   - the AI step failed after 3 retries, or an email had no readable text (the request is kept for a person instead of being lost)

   The record keeps the `standard_queue` it would have gone to, so the reviewer can forward it in one step.
6. **Output.** Every record is:
   - sent to its queue (Webhook.site stands in for Jira, Slack, PagerDuty, etc.)
   - collected into `arcvault_triage_output.json` and uploaded to a Google Drive folder by "Upload file" (one file per run, named with the date and time); you can also download it from the "Convert to JSON File" node
   - added as a row to Google Sheets: every record to the **All Requests** tab, and escalated records also to the **Escalations** tab (the human review queue)
   - returned to the webhook caller

### Support guide chat

The portal has a "How does this work?" chat that calls Claude (`claude-haiku-5-5`) **directly from the browser**, with tool use:

| Tool | What it does | Example question |
|---|---|---|
| `lookup_request` | Finds a request sent from this browser session by its ID, and shares only category, priority, queue, review status and summary. | "Where is my request PORTAL-MXIWVGKZ?" |
| `preview_routing` | Runs the **same** routing table and escalation rules as "Route & Escalate", so "what if" answers are exact, not guessed. | "Where would a $700 billing error go?" |
| `submit_request` | Files a real request through the same n8n webhook as the form. Claude collects the email and description, then the page shows a **confirmation card**; nothing is sent until the customer clicks **Send**. The routing board animates and the chat replies with the request ID, team and priority. | "I want to report a problem. My email is priya@example.com" |

All three tools run in the page; Claude decides when to call them, and sending a request always needs the customer's click. The API key lives in `portal/config.js`, which is git-ignored (copy `portal/config.example.js` to create it). Browsers can't read `.env` files, so `config.js` plays that role for a static page. This is fine for a local demo, but anyone who can open the page can read `config.js`, so don't host it publicly with a real key. In production the chat call would go through a backend (for example an n8n webhook) that holds the key.

## Setup

1. **Import:** in n8n, go to Workflows → Import from File and choose `workflow/ArcVault_Triage_Workflow.json`.
2. **Claude:** create an Anthropic credential with your API key and select it on both "Claude Model" nodes (Classify and Enrich use `claude-sonnet-5-5`).
3. **Queues:** in the "Normalize Input" node, set `QUEUE_WEBHOOK_URL` to your own Webhook.site URL.
4. **Gmail (optional):** on the Gmail Trigger node, create a Gmail OAuth2 credential. Only unread emails with `[ArcVault]` in the subject are processed. If you don't use Gmail, delete the node or swap in the Email Trigger (IMAP) node.
5. **Google Sheets:** create a Google Sheet with two empty tabs named **All Requests** and **Escalations**. In both "Sheets:" nodes, select your Google Sheets OAuth2 credential, paste the sheet URL, and pick the tab. Headers are written automatically on the first run.
6. **Drive folder:** in "Upload file", select a Google Drive OAuth2 credential and set **Parent Folder** to your folder (paste its ID or pick it from the list).
7. **Output file:** open a finished execution and download `arcvault_triage_output.json` from the "Convert to JSON File" node. (The workflow doesn't write to disk, so it works on n8n Cloud.)
8. **Run:** click **Execute workflow** to process the 5 sample messages.

## Using the support portal

Open `portal/index.html` in a browser (or serve the folder with `npx serve portal`).

1. Copy `portal/config.example.js` to `portal/config.js` and fill in:
   - `ANTHROPIC_API_KEY`: needed only for the chat.
   - `N8N_WEBHOOK_URL`: defaults to `https://rachadlakis.app.n8n.cloud/webhook/arcvault-intake` (workflow must be active). Use `/webhook-test/` instead right after clicking "Listen for test event".
   You can also change the webhook URL later in the portal's **Settings**.
2. Enter a valid work email (required; checked in the portal and again in n8n), type a request or pick a sample, then click **Send request**. Besides the 5 assessment samples there are 6 edge cases: a compromised account (security), a $4,800 refund (billing over $500), a vague message (low confidence), a bug plus a feature request in one message, a prompt-injection attempt, and a simple how-to question.
3. The portal shows which queue picked it up, why, the extracted details, and the full JSON record.
4. Click **How does this work?** (bottom right) to ask the support guide.

You can also pass the URL directly: `index.html?webhook=http://localhost:5678/webhook/arcvault-intake`.

The portal sends JSON as `text/plain`, which avoids a browser CORS preflight; the workflow parses it back to JSON.

## Example webhook call

Webhook requests must include a valid `email`, or Normalize Input rejects them.

```bash
curl -X POST http://localhost:5678/webhook/arcvault-intake \
  -H "Content-Type: application/json" \
  -d '{"source": "Email", "email": "jordan@example.com", "message": "Invoice #8821 shows a charge of $1,240 but our contract rate is $980/month."}'
```

## Notes and tradeoffs

- **Two Claude calls, not one.** Classification and enrichment are separate so each prompt stays focused, and the enrichment prompt can use the category. The cost is one extra call (about 2× latency).
- **Confidence is self-reported** by the model. It is useful as a signal but not perfectly calibrated; the prompt gives explicit bands to make it more consistent.
- **Routing and escalation are code, not AI.** They need to be predictable and auditable, and they are easy to unit-test.
- **Billing threshold.** Sample #3 has a $260 difference ($1,240 − $980), so it goes to Billing and is not escalated. The rule uses the size of the error, not the invoice total.
