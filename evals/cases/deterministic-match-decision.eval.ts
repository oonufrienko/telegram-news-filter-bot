export const deterministicMatchDecisionEval = {
  id: "eval-deterministic-match-decision",
  trace: ["FR-14", "FR-15", "FR-18", "NFR-5"],
  dimension: "decision-explainability",
  capability: "deterministic-matching",
  scenario:
    "Evaluate the approved five-term subscription against the positive post and inspect the returned operational decision.",
  produce: async () => {
    const { evaluatePost, prepareTerms } = await import("../../src/matching/index.js");
    return evaluatePost(
      prepareTerms("війна, росія, напад, планується, обстріл"),
      "Росія планує черговий обстріл України, Києва.",
    );
  },
  rubric: [
    "CRITICAL: decision is match=true with matched=3, required=3, distinct=5",
    "CRITICAL: output contains no configured terms or post body",
    "Counts make the fixed 60% ceiling decision auditable without semantic or AI reasoning",
  ],
};

// @trace FR-14, FR-15, FR-18, NFR-5
