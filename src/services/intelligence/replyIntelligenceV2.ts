type ReplyInput = {
  processed?: any;
  panic?: any;
  restore?: any;
  current?: any;
  fault?: {
    found?: boolean;
    family?: string | null;
    section?: string | null;
    rails?: string[];
    faultTypes?: string[];
    source?: string;
    confidence?: number;
    evidence?: string[];
    conflict?: boolean;
    conflictExplanation?: string[];
  };
};

type ReplyResult = {
  replyText: string;
  mode: "strong_diagnosis" | "follow_up" | "conflict_review";
};

function uniqueStrings(items: Array<string | undefined | null>): string[] {
  return Array.from(new Set(items.filter((item): item is string => Boolean(item && item.trim()))));
}

function firstNonEmpty(...values: Array<string | null | undefined>): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return null;
}

function normalizeModel(processed: any): string {
  return processed?.model || processed?.deviceModel || processed?.detectedModel || "Unknown Model";
}

function buildPossibleCauses(input: ReplyInput): string[] {
  return uniqueStrings([
    ...(input.fault?.faultTypes || []),
    ...(input.panic?.likelyFaultTypes || []),
    ...(input.restore?.likelyFaultTypes || []),
    ...(input.current?.likelyFaultTypes || []),
  ])
    .map((item) => item.replace(/_/g, " "))
    .slice(0, 4);
}

function buildWhyLines(input: ReplyInput): string[] {
  const why: string[] = [];

  if (input.fault?.source) {
    why.push(`source matched: ${input.fault.source}`);
  }

  if (input.panic?.found) {
    why.push(`panic matched: ${input.panic.family || input.panic.matchedKeyword || "panic signal"}`);
  }

  if (input.restore?.found) {
    why.push(
      `restore matched: ${input.restore.family || input.restore.matchedKeyword || "restore signal"}`
    );
  }

  if (input.current?.found) {
    why.push(
      `current matched: ${input.current.pattern || input.current.classification || "current pattern"}`
    );
  }

  for (const item of input.fault?.evidence || []) {
    if (typeof item === "string" && item.trim()) {
      why.push(item.trim());
    }
  }

  return uniqueStrings(why).slice(0, 3);
}

function buildCheckList(input: ReplyInput): string[] {
  const railChecks = uniqueStrings(
    [
      ...(input.fault?.rails || []),
      ...(input.panic?.likelyRails || []),
      ...(input.restore?.likelyRails || []),
    ].map((rail) => (rail ? `Check ${rail}` : ""))
  );

  const currentChecks = uniqueStrings(
    (input.current?.confidenceEvidence || [])
      .filter((item: unknown) => typeof item === "string")
      .map((item: string) => (item.startsWith("check order: ") ? item.replace("check order: ", "") : ""))
      .flatMap((item: string) => (item ? item.split(",").map((part) => part.trim()) : []))
  );

  return uniqueStrings([...railChecks, ...currentChecks]).slice(0, 5);
}

function buildFollowUpQuestions(input: ReplyInput): string[] {
  const questions = Array.isArray(input.processed?.questions) ? input.processed.questions : [];

  if (questions.length) {
    return uniqueStrings(questions).slice(0, 4);
  }

  return uniqueStrings([
    "Exact DC current reading kitna aa raha hai?",
    "Panic log ya restore error hai kya?",
    "Exact symptom batao: dead / restart / no display / no charge?",
    "Heat kis area me aa rahi hai?",
  ]).slice(0, 4);
}

function buildStrongDiagnosisReply(input: ReplyInput): string {
  const model = normalizeModel(input.processed);
  const section =
    firstNonEmpty(
      input.fault?.section,
      input.panic?.likelySections?.[0],
      input.restore?.likelySections?.[0],
      input.current?.likelyStages?.[0]
    ) || "Need More Data";
  const confidence = Number(input.fault?.confidence || 0);
  const rails = uniqueStrings([
    ...(input.fault?.rails || []),
    ...(input.panic?.likelyRails || []),
    ...(input.restore?.likelyRails || []),
  ]).slice(0, 5);
  const causes = buildPossibleCauses(input);
  const checks = buildCheckList(input);
  const whyLines = buildWhyLines(input);
  const signals = uniqueStrings([
    input.panic?.found ? `panic -> ${input.panic?.likelySections?.[0] || input.panic?.family}` : "",
    input.restore?.found
      ? `restore -> ${input.restore?.likelySections?.[0] || input.restore?.family}`
      : "",
    input.current?.found
      ? `current -> ${input.current?.likelyStages?.[0] || input.current?.pattern}`
      : "",
  ]);
  const primarySignal = signals[0] || (input.fault?.source && section ? `${input.fault.source} -> ${section}` : null);
  const secondarySignal = signals.find((item) => item !== primarySignal);

  return [
    `Model: ${model}`,
    `Likely Section: ${section}`,
    `Confidence: ${confidence}%`,
    primarySignal ? `Primary Signal: ${primarySignal}` : null,
    secondarySignal ? `Secondary Signal: ${secondarySignal}` : null,
    "",
    "Possible Causes:",
    ...(causes.length ? causes.map((item) => `- ${item}`) : ["- limited evidence, confirm rails first"]),
    "",
    "Next Checks:",
    ...(checks.length ? checks.map((item) => `- ${item}`) : ["- Check related power rails"]),
    ...(rails.length ? ["", `Rails: ${rails.join(", ")}`] : []),
    ...(whyLines.length ? ["", `Why: ${whyLines.join(" | ")}`] : []),
  ]
    .filter(Boolean)
    .join("\n");
}

function buildConflictReply(input: ReplyInput): string {
  const model = normalizeModel(input.processed);
  const conflictLines = Array.isArray(input.fault?.conflictExplanation)
    ? input.fault!.conflictExplanation!
    : [];
  const checks = buildCheckList(input);
  const causes = buildPossibleCauses(input);

  return [
    `Model: ${model}`,
    `Likely Section: ${input.fault?.section || "Need More Data"}`,
    `Confidence: ${Number(input.fault?.confidence || 0)}%`,
    "",
    "Possible Causes:",
    ...(causes.length ? causes.map((item) => `- ${item}`) : ["- Multiple diagnosis paths are competing"]),
    "",
    "Next Checks:",
    ...(checks.length ? checks.map((item) => `- ${item}`) : ["- Confirm exact current reading"]),
    ...(conflictLines.length ? ["", `Conflict: ${conflictLines.slice(0, 2).join(" | ")}`] : []),
  ]
    .filter(Boolean)
    .join("\n");
}

function buildFollowUpReply(input: ReplyInput): string {
  const model = normalizeModel(input.processed);
  const section =
    firstNonEmpty(
      input.fault?.section,
      input.panic?.likelySections?.[0],
      input.restore?.likelySections?.[0]
    ) || "Need More Data";

  return [
    `Model: ${model}`,
    `Likely Section: ${section}`,
    `Confidence: ${Number(input.fault?.confidence || 0)}%`,
    "",
    "Possible Causes:",
    "- Missing data, confidence kept low",
    "",
    "Next Checks:",
    ...buildFollowUpQuestions(input).map((item) => `- ${item}`),
  ].join("\n");
}

export async function buildReplyV2(input: ReplyInput): Promise<ReplyResult> {
  const confidence = Number(input.fault?.confidence || 0);

  if (input.fault?.conflict) {
    return {
      replyText: buildConflictReply(input),
      mode: "conflict_review",
    };
  }

  if (input.fault?.found && input.fault?.section && confidence >= 70) {
    return {
      replyText: buildStrongDiagnosisReply(input),
      mode: "strong_diagnosis",
    };
  }

  return {
    replyText: buildFollowUpReply(input),
    mode: "follow_up",
  };
}
