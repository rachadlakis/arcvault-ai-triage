// Flatten one triage record into a single spreadsheet row.
// Column names become the sheet headers (written automatically on the first run).
const r = $json;
const c = r.classification || {}, e = r.enrichment || {}, rt = r.routing || {};
const ids = e.identifiers || {};
const list = (a) => (Array.isArray(a) && a.length ? a.join(', ') : '');

return {
  json: {
    'Request ID': r.request_id,
    'Received At': r.received_at,
    'Source': r.source,
    'Sender': r.sender || '',
    'Message': r.raw_message,
    'Category': c.category,
    'Priority': c.priority,
    'Confidence': Math.round((c.confidence ?? 0) * 100) / 100,
    'Core Issue': e.core_issue,
    'Account IDs': list(ids.account_ids),
    'Invoice Numbers': list(ids.invoice_numbers),
    'Error Codes': list(ids.error_codes),
    'Other Identifiers': list(ids.other),
    'Urgency': e.urgency_signal,
    'Urgency Reason': e.urgency_reason,
    'Affected Scope': e.affected_scope,
    'Billing Disputed (USD)': e.billing_disputed_amount_usd ?? '',
    'Destination Queue': rt.destination_queue,
    'Standard Queue': rt.standard_queue,
    'Escalated': rt.escalated ? 'Yes' : 'No',
    'Escalation Reasons': list(rt.escalation_reasons),
    'Summary': r.summary,
    'Processed At': r.processed_at,
  },
};
