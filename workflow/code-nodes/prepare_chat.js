// Build the conversation text for the support guide assistant.
// The portal sends { question, history: [{ role: 'user'|'assistant', text }] } as text/plain JSON.
let raw = $json.body ?? $json;
if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { raw = { question: raw }; } }

// Curly braces are template syntax in the LLM chain, so swap them out of user text.
const clean = (t) => String(t ?? '').replace(/[{}]/g, (c) => (c === '{' ? '(' : ')')).trim().slice(0, 1500);

const question = clean(raw.question);
if (!question) throw new Error('No question in request');
const history = (Array.isArray(raw.history) ? raw.history : []).slice(-8)
  .map((m) => `${m.role === 'assistant' ? 'Assistant' : 'Customer'}: ${clean(m.text)}`)
  .join('\n');

const recent = clean(raw.recent_request_id).slice(0, 40);
const context = recent ? `(The customer's most recent request in this session has ID ${recent}.)\n\n` : '';

return {
  json: {
    question,
    conversation: context + (history ? `Earlier in this chat:\n${history}\n\nNew question: ${question}` : question),
  },
};
