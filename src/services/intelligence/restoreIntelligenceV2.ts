import { matchRestoreFamilies } from "./restoreKeywordEngine";
import { buildRestoreConfidence } from "./restoreConfidenceV2";

export async function runRestoreIntelligenceV2(input: {
  restoreText?: string | null;
  restorePercent?: number | null;
}) {
  const restoreText = input.restoreText || "";
  const matches = matchRestoreFamilies(restoreText);

  const top = matches[0] || null;

  let stageHint: string | null = null;

  if (input.restorePercent !== null && input.restorePercent !== undefined) {
    const p = input.restorePercent;
    if (p < 15) stageHint = "very_early_restore";
    else if (p < 35) stageHint = "early_restore";
    else if (p < 75) stageHint = "mid_restore";
    else stageHint = "late_restore";
  }

  const confidencePack = buildRestoreConfidence(top, stageHint);

  if (!top) {
    return {
      found: false,
      family: null,
      likelySections: [],
      likelyRails: [],
      likelyFaultTypes: [],
      falsePositiveChecks: [],
      nextChecks: [],
      confidence: 0,
      confidenceEvidence: [],
      stageHint,
    };
  }

  return {
    found: true,
    family: top.family,
    likelySections: top.likelySections,
    likelyRails: top.likelyRails,
    likelyFaultTypes: top.likelyFaultTypes,
    falsePositiveChecks: top.falsePositiveChecks,
    nextChecks: top.nextChecks,
    confidence: confidencePack.confidence,
    confidenceEvidence: confidencePack.evidence,
    stageHint,
  };
}