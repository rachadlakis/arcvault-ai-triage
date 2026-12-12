// STEPS 4-6 — ROUTING, STRUCTURED OUTPUT, HUMAN ESCALATION.
// Routing is plain code (not the LLM) so it is predictable, testable and easy to change.
const base = $('Normalize Input').item.json;
const cls = $('Parse Classification').item.json.classification;
const aiEnr = $json.output;
const enrichOk = Boolean(aiEnr && aiEnr.summary);
// If enrichment failed, keep the request with safe defaults so a person can read it.
const enr = enrichOk ? aiEnr : {
  core_issue: base.message.slice(0, 200),
  identifiers: { account_ids: [], invoice_numbers: [], error_codes: [], other: [] },
  urgency_signal: 'Medium',
  urgency_reason: 'AI details unavailable',
  affected_scope: 'unknown',
  billing_disputed_amount_usd: null,
  outage_signal: false,
  security_signal: false,
  needs_human_review: false,
  review_reason: '',
  summary: `AI processing failed, so this request needs a manual read. Message: ${base.message.slice(0, 300)}`,
};

// ---- Check extracted IDs really appear in the message (catches made-up values) ----
const hay = base.message.toLowerCase();
const appears = (v) => {
  const tokens = String(v).toLowerCase().match(/[a-z0-9]+/g) || [];
  if (!tokens.length) return false;
  if (tokens.every((t) => hay.includes(t))) return true;
  return tokens.filter((t) => /\d/.test(t)).some((t) => hay.includes(t)); // e.g. "HTTP 403" when the text says "403"
};
const unverified = [];
const ids = { ...(enr.identifiers || {}) };
for (const key of ['account_ids', 'invoice_numbers', 'error_codes']) {
  const list = Array.isArray(ids[key]) ? ids[key] : [];
  ids[key] = list.filter((v) => appears(v) || (unverified.push(`${key}: ${v}`), false));
}

// ---- Step 4: routing table ----
const ROUTES = {
  'Bug Report': 'Engineering',
  'Incident/Outage': 'Engineering On-Call',
  'Feature Request': 'Product',
  'Billing Issue': 'Billing',
  'Technical Question': 'Technical Support',
};
const FALLBACK_QUEUE = 'General Triage';            // unknown category
const ESCALATION_QUEUE = 'Human Review (Escalation)';
const CONFIDENCE_THRESHOLD = 0.70;
const BILLING_ESCALATION_USD = 500;

const standardQueue = ROUTES[cls.category] || FALLBACK_QUEUE;

// ---- Step 6: escalation rules ----
const reasons = [];
const text = base.message.toLowerCase();

if (!cls.ai_ok || !enrichOk) reasons.push('AI processing failed (needs a manual read)');
if (base.forced_review) reasons.push(base.forced_review);

if (cls.ai_ok !== false && cls.confidence < CONFIDENCE_THRESHOLD)
  reasons.push(`Low confidence (${cls.confidence.toFixed(2)} < ${CONFIDENCE_THRESHOLD})`);

if (cls.category === 'Incident/Outage')
  reasons.push('Classified as Incident/Outage');

// AI signals: Claude reads the meaning, so typos, other wording and "no outage" are handled.
if (enr.outage_signal === true) reasons.push('AI detected a possible outage');
if (enr.security_signal === true) reasons.push('AI detected a possible security problem');
// General AI judgement for anything the rules don't cover (legal threat, cancellation, privacy, abuse...).
if (enr.needs_human_review === true) reasons.push(`AI suggests review: ${String(enr.review_reason || 'no reason given').slice(0, 200)}`);

// Keyword backup on the customer's text: can only ADD a human review, never remove one.
const OUTAGE_PATTERNS = [/\boutage\b/, /\bdown for (all|everyone)\b/, /\ball users\b/, /\bmultiple users\b/, /\b(is|went) down\b/, /\bnot loading for (anyone|everyone)\b/];
const outageMatch = OUTAGE_PATTERNS.map((p) => text.match(p)).find((m) => m !== null);
if (outageMatch) reasons.push(`Outage keyword matched: "${outageMatch[0]}"`);

if (['multiple_users', 'all_users'].includes(enr.affected_scope))
  reasons.push(`Wide impact: ${enr.affected_scope}`);

const disputed = Number(enr.billing_disputed_amount_usd);
if (cls.category === 'Billing Issue' && disputed > BILLING_ESCALATION_USD)
  reasons.push(`Billing error > $${BILLING_ESCALATION_USD} ($${disputed})`);

const SECURITY_PATTERNS = [/\bbreach\b/, /\bunauthori[sz]ed access\b/, /\bdata leak\b/, /\bhacked\b/, /\bcompromised\b/];
if (SECURITY_PATTERNS.some(p => p.test(text)))
  reasons.push('Possible security incident');

const escalated = reasons.length > 0;

// ---- Step 5: final structured record ----
return {
  json: {
    request_id: base.request_id,
    source: base.source,
    sender: base.sender ?? null,
    received_at: base.received_at,
    raw_message: base.message,
    classification: {
      category: cls.category,
      priority: cls.priority,
      confidence: cls.confidence,
      reasoning: cls.reasoning,
      ai_ok: cls.ai_ok !== false && enrichOk,
    },
    enrichment: {
      core_issue: enr.core_issue,
      identifiers: ids,
      unverified_identifiers: unverified, // values the AI returned that are not in the message (removed)
      urgency_signal: enr.urgency_signal,
      urgency_reason: enr.urgency_reason,
      affected_scope: enr.affected_scope,
      billing_disputed_amount_usd: enr.billing_disputed_amount_usd ?? null,
      outage_signal: enr.outage_signal === true,
      security_signal: enr.security_signal === true,
      needs_human_review: enr.needs_human_review === true,
      review_reason: enr.needs_human_review === true ? String(enr.review_reason || '') : '',
    },
    routing: {
      standard_queue: standardQueue,
      destination_queue: escalated ? ESCALATION_QUEUE : standardQueue,
      escalated,
      escalation_reasons: [...new Set(reasons)],
    },
    summary: enr.summary,
    model: 'claude-sonnet-5-5',
    processed_at: DateTime.now().setZone('Asia/Beirut').startOf('second').toISO({ suppressMilliseconds: true }), // Lebanon time, e.g. 2026-12-11T16:52:45+02:00
  },
};
