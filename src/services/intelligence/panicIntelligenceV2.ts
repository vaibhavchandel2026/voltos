import { matchPanicFamilies } from "./panicKeywordEngine";
import { resolvePanicConflicts } from "./panicConflictResolver";
import { buildPanicConfidence } from "./panicConfidenceV2";

export async function runPanicIntelligenceV2(input: { panicText?: string | null }) {
  const panicText = input.panicText || "";

  const matches = matchPanicFamilies(panicText);
  const resolved = resolvePanicConflicts(matches);
  const confidencePack = buildPanicConfidence(resolved.topMatch, resolved.conflict);

  if (!resolved.topMatch) {
    return {
      found: false,
      family: null,
      likelySections: [],
      likelyRails: [],
      likelyFaultTypes: [],
      nextChecks: [],
      confidence: 0,
      confidenceEvidence: [],
      conflict: false,
      competingFamilies: [],
    };
  }

  return {
    found: true,
    family: resolved.topMatch.family,
    likelySections: resolved.topMatch.likelySections,
    likelyRails: resolved.topMatch.likelyRails,
    likelyFaultTypes: resolved.topMatch.likelyFaultTypes,
    nextChecks: resolved.topMatch.nextChecks,
    confidence: confidencePack.confidence,
    confidenceEvidence: confidencePack.evidence,
    conflict: resolved.conflict,
    competingFamilies: resolved.competingMatches.map((m) => m.family),
  };
}