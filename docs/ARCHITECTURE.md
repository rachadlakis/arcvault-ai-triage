# Architecture write-up

ArcVault receives unstructured support requests and sorts them by hand, so many end up in the wrong queue. This system reads each request, classifies and enriches it with Claude, routes it with fixed rules, and sends anything risky or unclear to a person first.

## 1. System design

```
Gmail ([ArcVault] subject) ─┐
Webhook (portal, API)      ─┼─► Normalize Input ─► Claude: Classify ─► Parse Classification ─► Claude: Enrich ─► Route & Escalate
Manual (5 samples)         ─┘        (code)          (Sonnet + schema)         (code)          (Sonnet + schema)        (code)
                                                                                                                         │
        ┌──────────────────────────────┬───────────────────────────────┬─────────────────────────────┬─────────────────┘
        ▼                              ▼                               ▼                             ▼
 Respond to Webhook             Route by Queue (Switch)         Flatten for Sheets             Convert to JSON File
 (reply to the portal)          → 7 queue endpoints             → All Requests tab             (downloadable output)
                                  (Webhook.site stands in        → Escalations tab (if escalated)
                                   for Jira / Slack / PagerDuty)
```

**What triggers what.** Each inbound message starts one n8n execution. Gmail is polled every minute for unread emails with `[ArcVault]` in the subject. The portal and any API client POST to the webhook. The manual trigger runs the 5 assessment samples in one go.

**Where state is held.** The workflow itself is stateless: each request is processed on its own. Results are stored in three places: the **Google Sheet** (the system of record: every request, plus a separate Escalations tab), the **queue endpoints** (each team's inbox), and a **JSON file** per run. The portal keeps only its own session (history table, counters) in the browser.

**Normalize first.** Every source has a different shape (email, form JSON, test data). One Normalize step turns them all into `{ request_id, source, sender, message }`, strips quoted email replies, caps length at 4,000 characters, and checks the reply email. Everything after it sees one shape.

**Two AI steps, then code.** Classification and enrichment are separate Claude calls with JSON schemas (Structured Output Parser). Separate prompts stay short and focused, and Enrich can use the category to decide what the receiving team needs. All decisions after that (routing, escalation) are plain code.

**Model.** `claude-sonnet-5-5` for Classify and Enrich: accuracy and reliable structured output matter more than a few cents here. `claude-haiku-5-5` for the portal's support guide chat, where speed and cost matter more. Claude is pay-as-you-go; the 5 samples cost a few cents.

## 2. Routing logic

| Category | Queue | Why |
|---|---|---|
| Bug Report | Engineering | something is broken for a customer |
| Incident/Outage | Engineering On-Call | needs someone now, not in the backlog |
| Feature Request | Product | roadmap input, not a fix |
| Billing Issue | Billing | invoices and charges |
| Technical Question | Technical Support | how-to and setup |
| anything else | General Triage | safe fallback, never dropped |

Routing lives in code, not in the prompt, because it has to be **predictable, testable and easy to change**. Changing a team's queue is a one-line edit with no risk of changing how the model classifies. The Switch node then makes each route visible on the canvas.

## 3. Escalation logic

A request goes to **Human Review** instead of its usual queue if **any** of these is true:

| Rule | Why |
|---|---|
| Confidence below 0.70 | a wrong queue costs more time than a quick human check |
| Classified as Incident/Outage, or Claude's `outage_signal` is true | outages need a fast human decision |
| Claude's `security_signal` is true | must never wait in a normal queue |
| Claude's `needs_human_review` is true (with a one-line `review_reason`) | catches what no rule anticipated: legal threats, cancellation threats, privacy or data-deletion requests, abuse, policy exceptions |
| Backup keywords in the customer's text: outage words ("outage", "down for all", "multiple users", "is down") or security words ("breach", "hacked", "compromised"...) | a safety net if the model misses something; it can add a review, never remove one |
| Affected scope is multiple or all users | wide impact |
| Billing error over $500 (the size of the error, not the invoice total) | money and trust; sample #3 is a $260 error, so it stays with Billing |
| The AI step failed, or the email had no readable text | the request is kept, not lost |

Rules are based mainly on structured fields from Claude (category, confidence, scope, amount, and two yes/no signals for outage and security), because the model understands typos, other wording, negation and other languages, while raw keywords don't. The general review flag is told to be used rarely; its share of requests should be measured and the prompt tightened if it floods the human queue. Keyword checks on the customer's text stay only as a backup: they can add a human review if the model misses something, but never remove one. The tradeoff is that "there is no outage" still gets reviewed, which is the safe direction. Each record keeps `escalation_reasons` and the `standard_queue` it would have gone to, so the reviewer can forward it in one step. Escalated requests are logged in both Sheet tabs: All Requests is the full history, Escalations is the review queue.

**Safety checks around the model.** Customer text is passed inside `<message>` tags and every prompt says to treat it as data (tested with a prompt-injection sample). Confidence is clamped to 0–1 (and `85` becomes `0.85`). Extracted account IDs, invoice numbers and error codes are checked against the message text, and anything not found is removed and listed as `unverified_identifiers`.

## 4. At production scale

**Reliability.** Each Claude call retries 3 times; if it still fails, the request goes to Human Review with "AI processing failed" instead of being lost. Next steps: a dead-letter queue for failed runs, an alert when a Sheets or queue write fails (today they continue silently), idempotency keys so a resent email isn't processed twice (this happened once in the final run: the same Gmail message was processed twice, 4 minutes apart, with confidence 0.72 and then 0.80), and queue mode in n8n so spikes are absorbed by workers.

**Cost.** Two Sonnet calls per request. To cut cost: cache the fixed system prompts (they were kept identical across requests for this reason), move enrichment to Haiku for simple categories, or merge both steps into one call once quality is proven on real data.

**Latency.** About 5–10 seconds per request, mostly the two model calls. The portal reply could be sent after classification, with enrichment finishing in the background; Gmail polling every minute could become a push trigger.

**Security.** Add header auth or a signature to the webhook (today anyone with the URL can post and spend Claude calls), rate-limit it, keep real customer data away from Webhook.site, and move the portal chat's Claude call behind a backend so no key reaches the browser.

**Quality.** Log reviewer corrections (which queue a request was finally moved to) and use them to measure accuracy per category, tune the 0.70 threshold, and add few-shot examples where the model is weakest.

## 5. Phase 2 (one more week)

1. **Feedback loop:** a "Correct queue" column in the Escalations tab; a weekly accuracy report from it.
2. **Evaluation set:** 50–100 labelled synthetic requests run on every prompt change, so prompts are changed with numbers, not guesses.
3. **Real destinations:** Jira for Engineering, a Slack channel for On-Call with an @here for outages, Zendesk for Billing.
4. **Duplicate and thread detection:** link follow-up emails to the original request instead of creating a new one.
5. **Multi-topic messages:** a `secondary_category`, so "bug + feature request" creates two linked tickets.
6. **Email verification** for chat submissions, and an auto-acknowledgement email with the request ID.
