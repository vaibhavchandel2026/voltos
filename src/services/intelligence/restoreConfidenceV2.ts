import type { RestoreFamilyMatch } from "./restoreKeywordEngine";

export function buildRestoreConfidence(match: RestoreFamilyMatch | null, stageHint?: string | null) {
  if (!match) {
    return {
      confidence: 0,
      evidence: [],
    };
  }

  let confidence = 40;

  confidence += Math.min(match.codeMatches.length * 25, 35);
  confidence += Math.min(match.primaryMatches.length * 12, 25);
  confidence += Math.min(match.supportingMatches.length * 5, 15);

  if (stageHint) confidence += 8;

  const evidence = [
    `restore family matched: ${match.family}`,
    `error code matches: ${match.codeMatches.join(", ") || "none"}`,
    `primary indicators: ${match.primaryMatches.join(", ") || "none"}`,
    `supporting indicators: ${match.supportingMatches.join(", ") || "none"}`,
    stageHint ? `stage hint used: ${stageHint}` : "no stage hint used",
  ];

  return {
    confidence: Math.max(0, Math.min(confidence, 95)),
    evidence,
  };
}