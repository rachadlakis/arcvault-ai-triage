# Prompts

Every prompt the system uses, exactly as it runs. In n8n, the user prompts are **Expression** fields: `{{ ... }}` is filled in per request.

| File | Used by | Model | Notes |
|---|---|---|---|
| `classify_system_prompt.md` | n8n: **Claude: Classify** (system message) | claude-sonnet-5-5 | Categories, tie-breakers, priority rubric, confidence bands, injection rule. Fixed for every request. |
| `classify_user_prompt.md` | n8n: **Claude: Classify** (prompt) | | One instruction + the customer message in `<message source="...">` tags. |
| `schema_classification.json` | n8n: **Classification Schema** (Structured Output Parser) | | `reasoning` first, then `category`, `priority`, `confidence` (0-1). |
| `enrich_system_prompt.md` | n8n: **Claude: Enrich** (system message) | claude-sonnet-5-5 | What to extract and how; facts only from the message. Fixed for every request. |
| `enrich_user_prompt.md` | n8n: **Claude: Enrich** (prompt) | | Request ID + the classification from the previous step + the message in tags. |
| `schema_enrichment.json` | n8n: **Enrichment Schema** (Structured Output Parser) | | Core issue, identifiers, urgency, affected scope, disputed billing amount, summary. |
| `support_guide_system_prompt.md` | Portal chat (`portal/index.html`) | claude-haiku-5-5 | How intake works, the three tools, answer style, injection rule. |
| `support_guide_tools.json` | Portal chat | | `lookup_request`, `preview_routing`, `submit_request` (needs the customer's click to send). |

## Pattern

- **System prompt = the rules.** The same text for every request, so it is easy to test and can be cached.
- **User prompt = this request.** One clear instruction, then the customer's text inside `<message source="...">` tags.
- **Customer text is data.** Every prompt says to ignore instructions inside the message. The portal's *Prompt injection* sample tests this.
- **Structured output.** Each n8n step has a JSON schema, so downstream code never parses free text.
- **Decisions in code.** Routing and escalation are not in any prompt; they live in the *Route & Escalate* node.
