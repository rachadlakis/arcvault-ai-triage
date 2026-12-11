// TOOL: preview_routing
// Runs the SAME routing table and escalation rules as "Route & Escalate", on a hypothetical request.
// The agent fills in the fields; this code makes the decision, so the answer is exact.
const q = typeof query === 'string' ? JSON.parse(query) : query;

const ROUTES = {
  'Bug Report': 'Engineering',
  'Incident/Outage': 'Engineering On-Call',
  'Feature Request': 'Product',
  'Billing Issue': 'Billing',
  'Technical Question': 'Technical Support',
};
const ESCALATION_QUEUE = 'Human Review (Escalation)';
const CONFIDENCE_THRESHOLD = 0.70;
const BILLING_ESCALATION_USD = 500;

const category = q.category;
const confidence = Number(q.confidence ?? 1);
const text = String(q.message ?? '').toLowerCase();
const scope = q.affected_scope || 'unknown';
const billing = Number(q.billing_error_usd ?? 0);

const standardQueue = ROUTES[category] || 'General Triage';
const reasons = [];
if (confidence < CONFIDENCE_THRESHOLD) reasons.push(`confidence ${Math.round(confidence * 100)}% is below 70%`);
if (category === 'Incident/Outage') reasons.push('it is an incident or outage');
const OUTAGE = [/\boutage\b/, /\bdown for (all|everyone)\b/, /\ball users\b/, /\bmultiple users\b/, /\b(is|went) down\b/, /\bnot loading for (anyone|everyone)\b/];
const hit = OUTAGE.find((p) => p.test(text));
if (hit) reasons.push(`the message mentions "${text.match(hit)[0]}"`);
if (['multiple_users', 'all_users'].includes(scope)) reasons.push('many users are affected');
if (category === 'Billing Issue' && billing > BILLING_ESCALATION_USD) reasons.push(`the billing error ($${billing}) is over $${BILLING_ESCALATION_USD}`);
if ([/\bbreach\b/, /\bunauthori[sz]ed access\b/, /\bdata leak\b/, /\bhacked\b/, /\bcompromised\b/].some((p) => p.test(text)))
  reasons.push('it mentions a possible security problem');

const escalated = reasons.length > 0;
return JSON.stringify({
  standard_queue: standardQueue,
  destination_queue: escalated ? ESCALATION_QUEUE : standardQueue,
  escalated,
  reasons: [...new Set(reasons)],
});
