# Submission checklist

Send to your recruiting contact at Valsoft, subject **AI Engineer Assessment — [Your Name]**, within 2 business days.

## Deliverables

| Brief | Deliverable | Where | Status |
|---|---|---|---|
| 4.1 Working workflow | n8n workflow JSON + Loom walkthrough | [`workflow/ArcVault_Triage_Workflow.json`](../workflow/ArcVault_Triage_Workflow.json) + Loom link | ☐ record Loom |
| 4.2 Structured output | JSON for the 5 samples + Google Sheet | `output/arcvault_triage_output.json` + Sheet link | ☐ do a real run (see below) |
| 4.3 Prompt documentation | prompts + one paragraph each | [`docs/PROMPTS.md`](PROMPTS.md), [`workflow/prompts/`](../workflow/prompts/) | ✅ |
| 4.4 Architecture write-up | 1–2 pages | [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) | ✅ |
| Interview prep | what the AI got wrong | [`docs/AI_FIXES.md`](AI_FIXES.md) | ✅ |

## Final run (for 4.2)

1. In n8n, check the credentials on both Claude Model nodes and both Sheets nodes.
2. Clear the **All Requests** and **Escalations** tabs (keep row 1).
3. In **Load Sample Messages**, set `const SET = 'assessment';` (5 samples), then click **Execute workflow**. Switch back to `'edge'` afterwards to test the 8 edge cases.
4. Open the execution → **Convert to JSON File** → download `arcvault_triage_output.json`.
5. Save it as `output/arcvault_triage_output.json` in this repo.
6. Check every record: category, priority, confidence, identifiers, queue, escalation flag and summary are filled in; #5 (dashboard) is escalated; #3 (invoice, $260) is not.

## Demo video (about 4 minutes)

1. **The problem (20s):** unstructured requests, sorted by hand, wrong queues.
2. **The workflow (60s):** walk the n8n canvas left to right: triggers → Normalize → Classify → Enrich → Route & Escalate → Switch / Sheets / JSON / reply.
3. **Manual run (40s):** run the 5 samples; show the Sheet filling in and Webhook.site receiving each queue.
4. **Portal (60s):** send "Invoice mismatch" (goes to Billing), then "Dashboard down" (token stops at On-Call, then moves to Human Review). Point to the reasons and the confidence gauge.
5. **Edge cases (30s):** "Prompt injection" (instruction ignored, still escalated) and "Vague message" (low confidence → human).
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
> - Demo video: [Loom link]
> - Output records: [Google Sheet link] (also `output/arcvault_triage_output.json` in the repo)
>
> Start with `docs/ARCHITECTURE.md` and `docs/PROMPTS.md`. I'm happy to do a live demo in the interview.
>
> Best regards,
> [Your Name]
