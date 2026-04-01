import type { PanicFamilyMatch } from "./panicKeywordEngine";

export function buildPanicConfidence(match: PanicFamilyMatch | null, conflict: boolean) {
  if (!match) {
    return {
      confidence: 0,
      evidence: [],
    };
  }

  let confidence = 45;

  confidence += Math.min(match.primaryMatches.length * 20, 40);
  confidence += Math.min(match.supportingMatches.length * 8, 20);

  if (conflict) confidence -= 15;

  const evidence = [
    `panic family matched: ${match.family}`,
    `primary keywords: ${match.primaryMatches.join(", ") || "none"}`,
    `supporting keywords: ${match.supportingMatches.join(", ") || "none"}`,
    conflict ? "conflict detected with another family" : "no strong conflict detected",
  ];

  return {
    confidence: Math.max(0, Math.min(confidence, 95)),
    evidence,
  };
}