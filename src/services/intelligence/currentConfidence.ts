export function buildCurrentConfidenceEvidence(input: {
  current?: number | null;
  classification?: string;
  stageHint?: string;
  checks?: string[];
}): string[] {
  const evidence: string[] = [];

  if (typeof input.current === "number") {
    evidence.push(`current reading: ${input.current.toFixed(3)}A`);
  }

  if (input.classification) {
    evidence.push(`classification: ${input.classification}`);
  }

  if (input.stageHint) {
    evidence.push(`stage hint: ${input.stageHint}`);
  }

  if (Array.isArray(input.checks) && input.checks.length > 0) {
    evidence.push(`check order: ${input.checks.join(", ")}`);
  }

  return evidence;
}