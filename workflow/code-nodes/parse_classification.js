// Check the classification from Claude and pass it on with the original message.
const base = $('Normalize Input').item.json;
const c = $json.output;
if (!c || !c.category) throw new Error(`Classification failed for ${base.request_id}`);

return {
  json: {
    ...base,
    classification: {
      category: c.category,
      priority: c.priority,
      confidence: Math.max(0, Math.min(1, Number(c.confidence) || 0)), // clamp to 0..1
      reasoning: c.reasoning,
      fallback: { used: false },
    },
  },
};
