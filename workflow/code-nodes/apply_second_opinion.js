// FALLBACK for low-confidence classifications (< 0.70).
// A stronger model gave a second opinion. Decide which classification to keep.
const CONFIDENCE_THRESHOLD = 0.70;
const base = $('Parse Classification').item.json;
const first = base.classification;
const s = $json.output;
if (!s || !s.category) throw new Error(`Second opinion failed for ${base.request_id}`);

const second = {
  category: s.category,
  priority: s.priority,
  confidence: Math.max(0, Math.min(1, Number(s.confidence) || 0)),
  reasoning: s.reasoning,
};
const resolved = second.confidence >= CONFIDENCE_THRESHOLD;
const outcome = !resolved ? 'still_uncertain' : (second.category === first.category ? 'confirmed' : 'changed');

return {
  json: {
    ...base,
    classification: {
      ...second, // the second opinion wins: it read the message with more care
      fallback: {
        used: true,
        outcome, // confirmed | changed | still_uncertain
        first_pass: { category: first.category, priority: first.priority, confidence: first.confidence, reasoning: first.reasoning },
        second_opinion: { category: second.category, confidence: second.confidence, alternative_category: s.alternative_category ?? null },
        second_opinion_model: 'claude-opus-5-5',
      },
    },
  },
};
