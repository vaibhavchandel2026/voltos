import { RESTORE_FAMILIES } from "./restoreFamilies";

export type RestoreFamilyMatch = {
  familyId: string;
  family: string;
  codeMatches: string[];
  primaryMatches: string[];
  supportingMatches: string[];
  totalMatches: number;
  score: number;
  likelySections: string[];
  likelyRails: string[];
  likelyFaultTypes: string[];
  falsePositiveChecks: string[];
  nextChecks: string[];
};

export function matchRestoreFamilies(text: string): RestoreFamilyMatch[] {
  const lower = (text || "").toLowerCase();
  const results: RestoreFamilyMatch[] = [];

  for (const family of RESTORE_FAMILIES) {
    const codeMatches = family.errorCodes.filter((c) => lower.includes(c.toLowerCase()));
    const primaryMatches = family.primaryIndicators.filter((k) => lower.includes(k.toLowerCase()));
    const supportingMatches = family.supportingIndicators.filter((k) => lower.includes(k.toLowerCase()));
    const totalMatches = codeMatches.length + primaryMatches.length + supportingMatches.length;

    if (codeMatches.length || primaryMatches.length >= 1) {
      const score =
        codeMatches.length * 35 +
        primaryMatches.length * 20 +
        supportingMatches.length * 8;

      results.push({
        familyId: family.id,
        family: family.family,
        codeMatches,
        primaryMatches,
        supportingMatches,
        totalMatches,
        score,
        likelySections: family.likelySections,
        likelyRails: family.likelyRails,
        likelyFaultTypes: family.likelyFaultTypes,
        falsePositiveChecks: family.falsePositiveChecks,
        nextChecks: family.nextChecks,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}