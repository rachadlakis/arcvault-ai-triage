// STEPS 4-6 — ROUTING, STRUCTURED OUTPUT, HUMAN ESCALATION.
// Routing is plain code (not the LLM) so it is predictable, testable and easy to change.
// Both paths (confident, and low-confidence + second opinion) meet at "Merge Classifications".
const base = $('Merge Classifications').item.json;
const cls = base.classification;
const enr = $json.output;
if (!enr || !enr.summary) throw new Error(`Enrichment failed for ${base.request_id}`);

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

// Step 4 fallback already ran: anything still below the threshold was checked twice and is still unclear.
if (cls.confidence < CONFIDENCE_THRESHOLD)
  reasons.push(cls.fallback?.used
    ? `Low confidence after second opinion (${cls.confidence.toFixed(2)} < ${CONFIDENCE_THRESHOLD})`
    : `Low confidence (${cls.confidence.toFixed(2)} < ${CONFIDENCE_THRESHOLD})`);

if (cls.category === 'Incident/Outage')
  reasons.push('Classified as Incident/Outage');

const OUTAGE_PATTERNS = [/\boutage\b/, /\bdown for (all|everyone)\b/, /\ball users\b/, /\bmultiple users\b/, /\b(is|went) down\b/, /\bnot loading for (anyone|everyone)\b/];
const hit = OUTAGE_PATTERNS.find(p => p.test(text));
if (hit) reasons.push(`Outage keyword matched: ${hit.source.replace(/\\b/g, '')}`);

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
      fallback: cls.fallback ?? { used: false },
    },
    enrichment: {
      core_issue: enr.core_issue,
      identifiers: enr.identifiers,
      urgency_signal: enr.urgency_signal,
      urgency_reason: enr.urgency_reason,
      affected_scope: enr.affected_scope,
      billing_disputed_amount_usd: enr.billing_disputed_amount_usd ?? null,
    },
    routing: {
      standard_queue: standardQueue,
      destination_queue: escalated ? ESCALATION_QUEUE : standardQueue,
      escalated,
      escalation_reasons: [...new Set(reasons)],
    },
    summary: enr.summary,
    model: cls.fallback?.used ? 'claude-sonnet-5-5 + claude-opus-5-5 (second opinion)' : 'claude-sonnet-5-5',
    processed_at: new Date().toISOString(),
  },
};
