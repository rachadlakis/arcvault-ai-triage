// Check the classification from Claude and pass it on with the original message.
// If the AI step failed (API down, rate limit, bad JSON after 3 tries), the node continues with an
// error item instead of stopping. We keep the request and mark it for a person to read.
const base = $('Normalize Input').item.json;
const c = $json.output;

let classification;
if (c && c.category) {
  let confidence = Number(c.confidence);
  if (confidence > 1 && confidence <= 100) confidence = confidence / 100; // model answered 85 instead of 0.85
  classification = {
    category: c.category,
    priority: c.priority,
    confidence: Math.max(0, Math.min(1, confidence || 0)), // clamp to 0..1
    reasoning: c.reasoning,
    ai_ok: true,
  };
} else {
  classification = {
    category: 'Unclassified',
    priority: 'Medium',
    confidence: 0,
    reasoning: `AI classification failed: ${String($json.error || 'no valid output').slice(0, 200)}`,
    ai_ok: false,
  };
}

return { json: { ...base, classification } };
