# Submission checklist

Send to your recruiting contact at Valsoft, subject **AI Engineer Assessment — [Your Name]**, within 2 business days.

## Deliverables

| Brief | Deliverable | Where | Status |
|---|---|---|---|
| 4.1 Working workflow | n8n workflow JSON + Loom walkthrough | [`workflow/ArcVault_Triage_Workflow.json`](../workflow/ArcVault_Triage_Workflow.json) + [Loom](https://www.loom.com/share/609a8e877edf4feaab9a752201c7b7fd) | ✅ |
| 4.2 Structured output | JSON for the 5 samples + Google Sheet | [`output/arcvault_triage_output.json`](../output/arcvault_triage_output.json) + [Google Sheet](https://docs.google.com/spreadsheets/d/1acxaAG1nluqyfnNJbgZJPrVFDY7cHcGHzofObhen-9w/edit?usp=sharing) | ✅ |
| 4.3 Prompt documentation | prompts + one paragraph each | [`docs/PROMPTS.md`](PROMPTS.md), [`workflow/prompts/`](../workflow/prompts/) | ✅ |
| 4.4 Architecture write-up | 1–2 pages | [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) | ✅ |
| Interview prep | what the AI got wrong | [`docs/AI_FIXES.md`](AI_FIXES.md) | ✅ |

## Final run (for 4.2)

Each sample from the brief comes in through a different channel, so all three inputs are shown.

1. In n8n, check the credentials (Claude x2, Sheets x2, Drive, Gmail), clear both Sheet tabs (keep row 1), and make the workflow **Active**.
2. **Email:** send sample #1 (403 login error) to the connected Gmail with the subject `[ArcVault] Can't log in`. Wait up to 1 minute (Gmail is polled every minute).
3. **Portal:** send sample #2 (Bulk export idea).
4. **Manual:** click **Execute workflow** with samples REQ-003 to REQ-010 in Load Sample Messages: samples #3, #4 and #5 plus 5 edge cases (security, $4,800 refund, vague message, bug + feature, prompt injection).
5. Result: **10 rows** in All Requests (escalated ones also in Escalations) and **3 JSON files** in the Drive folder (one per run).
6. For the submission, share the Google Sheet, and merge the 3 JSON files into `output/arcvault_triage_output.json`.
7. Check every record: category, priority, confidence, identifiers, queue, escalation flag and summary are filled in; #5 (dashboard) is escalated; #3 (invoice, $260) is not.

## Demo video (about 4 minutes)

1. **The problem (20s):** unstructured requests, sorted by hand, wrong queues.
2. **The workflow (60s):** walk the n8n canvas left to right: triggers → Normalize → Classify → Enrich → Route & Escalate → Switch / Sheets / JSON / reply.
3. **Email (40s):** show the email you sent (sample #1), then the new row in the Sheet and the request on Webhook.site.
4. **Portal (60s):** send "Bulk export idea" (Product) and "Invoice mismatch" (Billing). Point to the confidence gauge, the details found and the summary.
5. **Manual run (40s):** run samples #4, #5 and the 6 edge cases. In the Sheet, point to the dashboard outage, the compromised account, the $4,800 refund, the vague message and the prompt injection going to Human Review, each with its reason.
6. **Chat (20s):** "Where would a $700 billing error go?", then send a sample from the chat.
7. **Close (10s):** routing is code, AI does judgement, anything unclear reaches a person.

## Email template

> Subject: AI Engineer Assessment — [Your Name]
>
> Hi [Name],
>
> Please find my submission for the AI Engineer assessment:
>
> - Repository (workflow, prompts, portal, write-ups): https://github.com/rachadlakis/arcvault-ai-triage
> - Demo video: https://www.loom.com/share/609a8e877edf4feaab9a752201c7b7fd
> - Output records: https://docs.google.com/spreadsheets/d/1acxaAG1nluqyfnNJbgZJPrVFDY7cHcGHzofObhen-9w/edit?usp=sharing (also `output/arcvault_triage_output.json` in the repo)
> - JSON files: https://drive.google.com/drive/folders/10cHgOJFcqM0QqgqYCE2NdxUYVp-bMpIT?usp=sharing
>
> Start with `docs/ARCHITECTURE.md` and `docs/PROMPTS.md`. I'm happy to do a live demo in the interview.
>
> Best regards,
> [Your Name]
