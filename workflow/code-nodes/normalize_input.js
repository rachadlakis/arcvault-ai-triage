// STEP 1 — INGESTION: one clean record, whatever started the workflow.
//  - Webhook: { body: { request_id?, source, message } }
//  - Form:    { Source, Message, submittedAt }
//  - Manual:  { request_id, source, message } from "Load Sample Messages"
//  - Gmail:   { id, subject, text, from: { value: [{ address }] } }  (Simplify = off)

// Set your Webhook.site URL ONCE here. Every queue node posts to it with ?queue=<name>.
const QUEUE_WEBHOOK_URL = 'https://webhook.site/REPLACE-WITH-YOUR-ID';

// Remove quoted replies from email text: everything after "On ... wrote:" or "-----Original Message-----",
// plus any remaining lines that start with ">".
function stripQuoted(text) {
  let t = String(text ?? '').replace(/\r\n/g, '\n').replace(/[  ]/g, ' ');
  t = t.split(/\n[ \t]*On [^\n]{0,200}?(?:\n[^\n]{0,200}?){0,2}wrote:[ \t]*\n/i)[0];
  t = t.split(/\n[ \t]*-{2,}[ \t]*Original Message[ \t]*-{2,}/i)[0];
  t = t.split(/\n[ \t]*From:[^\n]*\n[ \t]*(?:Sent|Date):/i)[0];
  return t.split('\n').filter((l) => !/^\s*>/.test(l)).join('\n').trim();
}

let raw = $json.body ?? $json;
// The web portal sends JSON as text/plain (avoids a CORS preflight), so parse it here.
if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { raw = { message: raw }; } }
const isEmail = Boolean(raw.messageId || raw.threadId || raw.from?.value);

let source, message, sender = null, forcedReview = null;
if (isEmail) {
  source = 'Email';
  sender = raw.from?.value?.[0]?.address ?? raw.from?.text ?? raw.From ?? null;
  const subject = String(raw.subject ?? raw.Subject ?? '')
    .replace(/^\s*((re|fwd?|aw)\s*:\s*|\[?arcvault\]?\s*:?\s*)+/i, ''); // drop Re:/Fwd: and the [ArcVault] tag, in any order
  const body = stripQuoted(raw.text ?? raw.snippet ?? '');
  if (!body) {
    // Email with no readable text (often only attachments or images): don't drop it, send it to a person.
    forcedReview = 'Email has no readable text (it may contain only attachments or images)';
  }
  message = (subject ? `Subject: ${subject}\n\n` : '') + (body || '(This email has no text. It may contain only attachments or images.)');
} else {
  source = raw.source ?? raw.Source ?? ($json.formMode ? 'Web Form' : 'Unknown');
  sender = raw.email ?? null;
  message = String(raw.message ?? raw.Message ?? raw.text ?? '');
}
message = message.trim().slice(0, 4000); // cap very long emails (cost + prompt safety)
if (!message) throw new Error('Inbound request has no message text');

// Requests that arrive through the webhook (portal, chat, API) must include a valid reply email.
// Gmail already has a sender, and the manual samples are test data, so they are not checked.
const viaWebhook = $json.body !== undefined && $json.headers !== undefined;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
if (viaWebhook && !isEmail && !EMAIL_RE.test(String(sender ?? '').trim()))
  throw new Error('Rejected: a valid email address is required (for example name@company.com).');

return {
  json: {
    request_id: raw.request_id || (isEmail ? `EMAIL-${raw.id}` : `REQ-${Date.now()}`),
    source,
    sender,
    message,
    received_at: DateTime.now().setZone('Asia/Beirut').startOf('second').toISO({ suppressMilliseconds: true }), // Lebanon time, e.g. 2026-12-11T16:52:45+02:00
    forced_review: forcedReview,
    queue_webhook_url: QUEUE_WEBHOOK_URL,
  },
};
