# Prompt documentation

The full prompt text is in [`workflow/prompts/`](../workflow/prompts/), exactly as it runs. This page explains why each prompt is built the way it is.

**Shared pattern.** Every prompt splits **rules** (system prompt, the same for every request) from **this request** (user prompt). Customer text always sits inside `<message source="...">` tags and is described as data, not instructions. Output is forced into a JSON schema by n8n's Structured Output Parser. No prompt makes a routing decision: that is done in code.

---

## 1. Classify

- System: [`classify_system_prompt.md`](../workflow/prompts/classify_system_prompt.md)
- User: [`classify_user_prompt.md`](../workflow/prompts/classify_user_prompt.md)
- Schema: [`schema_classification.json`](../workflow/prompts/schema_classification.json) (`reasoning`, `category`, `priority`, `confidence`)
- Model: claude-sonnet-5-5

**Why it is built this way.** Each category gets a one-line definition, because the hard cases are at the borders, not in the middle. Two tie-breakers handle the borders the samples expose: "broken for one user" is a Bug Report while "broken for many" is an Incident, and "is there a way to…" is a Technical Question unless the customer clearly asks for something new (sample #4, Okta SSO). Priority uses a short rubric so it's consistent across messages. Confidence has explicit bands, plus a line saying a low score is the safe outcome, because models tend to report high confidence by default. The schema puts `reasoning` first, so the model explains itself before it commits to a category. **Tradeoffs:** confidence is still self-reported, not calibrated; one category per message loses mixed requests. **With more time:** add 2–3 short examples for the border cases, measure accuracy on a labelled set, and tune the 0.70 threshold from real reviewer corrections.

## 2. Enrich

- System: [`enrich_system_prompt.md`](../workflow/prompts/enrich_system_prompt.md)
- User: [`enrich_user_prompt.md`](../workflow/prompts/enrich_user_prompt.md)
- Schema: [`schema_enrichment.json`](../workflow/prompts/schema_enrichment.json)
- Model: claude-sonnet-5-5

**Why it is built this way.** Enrichment is a separate call so each prompt does one job. The user prompt passes the request ID and the classification from step 1, so the summary is written for the team that will receive it. The system prompt stays fixed, which makes it testable and cacheable. It says to copy identifiers exactly and never invent them, and code then double-checks this: any account ID, invoice number or error code that isn't in the message is removed. It also returns two yes/no signals, `outage_signal` and `security_signal`, so escalation can rely on the model's understanding of the message (typos, other wording, "there is no outage") instead of only on keywords in the customer's text. A third, general flag, `needs_human_review` with a one-line `review_reason`, covers situations no rule anticipated (legal threats, cancellation, privacy requests, abuse). It comes with short examples and the instruction to use it rarely, because a model left to judge "anything unusual" tends to over-escalate. All three can only add a human review, never remove one, so the defined rules stay predictable. The billing amount is defined as the **size of the error** (charged minus expected), not the invoice total, because that is what the $500 escalation rule needs. The summary must name the next action, so the receiving team can act without re-reading the message. **Tradeoffs:** a second call adds about half the latency and cost. **With more time:** try Haiku for enrichment on simple categories, or merge both calls once an evaluation set shows no loss in quality.

## 3. Support guide chat (portal)

- System: [`support_guide_system_prompt.md`](../workflow/prompts/support_guide_system_prompt.md)
- Tools: [`support_guide_tools.json`](../workflow/prompts/support_guide_tools.json) (`lookup_request`, `preview_routing`, `submit_request`)
- Model: claude-haiku-5-5

**Why it is built this way.** The prompt contains a plain-language copy of the pipeline (steps, routing table, escalation rules) and says this is its only source of truth, so the assistant explains the real system instead of guessing. Facts that must be exact come from tools, not from the prompt: `preview_routing` runs the same rules as the workflow, so "where would a $700 billing error go?" gets the real answer. `submit_request` only prepares a confirmation card; the page sends nothing until the customer clicks Send, so the model can never file a request on its own. Haiku is used because chat needs speed more than depth. **Tradeoffs:** the pipeline description is duplicated in the prompt and must be kept in sync with the code; the key is in a local config file, which is fine for a demo only. **With more time:** generate the prompt's rules section from the same config as the routing code, and move the Claude call behind a backend.
