import { PANIC_FAMILIES, PanicFamily } from "./panicFamilies";

export type PanicFamilyMatch = {
  familyId: string;
  family: string;
  primaryMatches: string[];
  supportingMatches: string[];
  totalMatches: number;
  score: number;
  likelySections: string[];
  likelyRails: string[];
  likelyFaultTypes: string[];
  nextChecks: string[];
};

export function matchPanicFamilies(text: string): PanicFamilyMatch[] {
  const lower = (text || "").toLowerCase();
  const tokenCount = lower.trim() ? lower.trim().split(/\s+/).length : 0;

  const results: PanicFamilyMatch[] = [];

  for (const family of PANIC_FAMILIES) {
    const primaryMatches = family.primaryKeywords.filter((k) => lower.includes(k));
    const supportingMatches = family.supportingKeywords.filter((k) => lower.includes(k));
    const totalMatches = primaryMatches.length + supportingMatches.length;

    const shortKeywordMode = tokenCount > 0 && tokenCount <= 3 && primaryMatches.length >= 1;

    if (
      primaryMatches.length >= family.minimumPrimaryMatches &&
      (totalMatches >= family.minimumTotalMatches || shortKeywordMode)
    ) {
      const score =
        primaryMatches.length * 30 +
        supportingMatches.length * 10 +
        (lower.includes("panic") ? 10 : 0);

      results.push({
        familyId: family.id,
        family: family.family,
        primaryMatches,
        supportingMatches,
        totalMatches,
        score,
        likelySections: family.likelySections,
        likelyRails: family.likelyRails,
        likelyFaultTypes: family.likelyFaultTypes,
        nextChecks: family.nextChecks,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
