# ArcVault AI Intake & Triage

An n8n workflow that reads inbound customer requests, uses Claude to classify and enrich them, routes each one to the right team queue, and flags risky or unclear requests for human review.

Built for the Valsoft AI Engineer technical assessment. ArcVault is a fictional company, and all data is synthetic.

## What's in this repo

| Path | What it is |
|---|---|
| `workflow/ArcVault_Triage_Workflow.json` | The n8n workflow. Import this into n8n. |
| `workflow/prompts/` | The system prompts and JSON schemas used by the three Claude steps. |
| `workflow/code-nodes/` | The JavaScript inside each Code node, as plain files for easy reading. |
| `portal/index.html` | A mock ArcVault support portal that sends requests to the workflow and shows the result. |

## How it works

```
Gmail  ─┐
Webhook ─┤                                       ┌── yes ─────────────────────────────┐
Form   ─┼─► Normalize ─► Claude: Classify ─► Confident? (≥ 0.70)                     ├─► Merge ─► Claude: Enrich ─► Route & Escalate ─► Switch ─► 7 queues
Manual ─┘    Input        (Sonnet)               └── no ─► Claude: Second Opinion ─► │                (Sonnet)          (code)        │
(5 samples)                                                (Opus)                    ┘                                                   ├─► JSON output file
                                                                                                                                         └─► Webhook response (portal)
```

1. **Ingestion.** Four triggers: Gmail (emails with `[ArcVault]` in the subject), a webhook (used by the portal), an n8n form, and a manual run of the 5 sample messages. All of them feed one "Normalize Input" step, so the rest of the flow sees the same shape.
2. **Classification.** Claude returns category, priority, confidence (0–1) and a short reason. A Structured Output Parser enforces the schema.
3. **Low-confidence fallback.** If confidence is below 0.70, a stronger model (Claude Opus) gives a second opinion. It is told what the first classifier said and why, compares the two most likely categories, and picks one.
   - Second opinion at or above 0.70: its answer is used and the request is routed normally (`fallback.outcome` is `confirmed` or `changed`).
   - Still below 0.70: the request goes to Human Review with both answers attached (`still_uncertain`).
   Only unclear messages pay for the bigger model. The record keeps the first and second answers under `classification.fallback`.
4. **Enrichment.** Claude extracts the core issue, identifiers (accounts, invoices, error codes), urgency, affected scope, any disputed billing amount, and a 2–3 sentence summary for the receiving team.
5. **Routing.** Plain code maps category to queue, so routing is predictable and easy to change:

   | Category | Queue |
   |---|---|
   | Bug Report | Engineering |
   | Incident/Outage | Engineering On-Call |
   | Feature Request | Product |
   | Billing Issue | Billing |
   | Technical Question | Technical Support |
   | Anything else | General Triage |

6. **Escalation.** A request goes to **Human Review** instead if any of these is true:
   - confidence is still below 0.70 after the second opinion
   - it is classified as Incident/Outage, or mentions outage words ("outage", "all users", "multiple users", "is down")
   - the affected scope is multiple users or all users
   - it is a billing issue with an error larger than $500
   - it mentions security words ("breach", "unauthorized access", "data leak", "hacked", "compromised")

   The record keeps the `standard_queue` it would have gone to, so the reviewer can forward it in one step.
7. **Output.** Every record is sent to its queue (Webhook.site stands in for Jira, Slack, PagerDuty, etc.), saved to `arcvault_triage_output.json`, and returned to the webhook caller.

## Setup

1. **Import:** in n8n, go to Workflows → Import from File and choose `workflow/ArcVault_Triage_Workflow.json`.
2. **Claude:** create an Anthropic credential with your API key and select it on all three "Claude Model" nodes. Classify and Enrich use `claude-sonnet-5-5`; the Second Opinion uses `claude-opus-5-5`.
3. **Queues:** in the "Normalize Input" node, set `QUEUE_WEBHOOK_URL` to your own Webhook.site URL.
4. **Gmail (optional):** on the Gmail Trigger node, create a Gmail OAuth2 credential. Only unread emails with `[ArcVault]` in the subject are processed. If you don't use Gmail, delete the node or swap in the Email Trigger (IMAP) node.
5. **Output file:** the file is written to `/home/node/.n8n-files/` (the Docker default). Change the path in "Write Output File" if your n8n runs elsewhere.
6. **Run:** click **Execute workflow** to process the 5 sample messages.

## Using the support portal

Open `portal/index.html` in a browser (or serve the folder with `npx serve portal`).

1. Click **Connect workflow** and paste the webhook URL:
   - test mode: `http://localhost:5678/webhook-test/arcvault-intake` (click "Listen for test event" in n8n first)
   - production: `http://localhost:5678/webhook/arcvault-intake` (workflow must be active)
2. Type a request or pick a sample, then click **Send request**.
3. The portal shows which queue picked it up, why, the extracted details, and the full JSON record.

You can also pass the URL directly: `index.html?webhook=http://localhost:5678/webhook/arcvault-intake`.

The portal sends JSON as `text/plain`, which avoids a browser CORS preflight; the workflow parses it back to JSON.

## Example webhook call

```bash
curl -X POST http://localhost:5678/webhook/arcvault-intake \
  -H "Content-Type: application/json" \
  -d '{"source": "Email", "message": "Invoice #8821 shows a charge of $1,240 but our contract rate is $980/month."}'
```

## Notes and tradeoffs

- **Fallback before escalation.** A low score from one model is often a hard message, not a truly ambiguous one. A second, more careful check resolves many of these without a person, and only the hard cases reach Human Review. The cost is one extra Opus call, paid only for low-confidence messages.
- **Two Claude calls, not one.** Classification and enrichment are separate so each prompt stays focused, and the enrichment prompt can use the category. The cost is one extra call (about 2× latency).
- **Confidence is self-reported** by the model. It is useful as a signal but not perfectly calibrated; the prompt gives explicit bands to make it more consistent.
- **Routing and escalation are code, not AI.** They need to be predictable and auditable, and they are easy to unit-test.
- **Billing threshold.** Sample #3 has a $260 difference ($1,240 − $980), so it goes to Billing and is not escalated. The rule uses the size of the error, not the invoice total.
