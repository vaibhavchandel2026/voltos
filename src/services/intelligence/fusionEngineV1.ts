export async function runFusionEngineV1(input: {
  processed: any;
  panic?: any;
  restore?: any;
  current?: any;
}) {
  const priorityOrder: Record<string, number> = {
    panic: 3,
    restore: 2,
    current: 1,
  };

  const candidates: any[] = [];

  if (input.panic?.found) {
    candidates.push({
      source: "panic",
      family: input.panic.family || "panic",
      section: input.panic.likelySections?.[0] || null,
      rails: input.panic.likelyRails || [],
      faultTypes: input.panic.likelyFaultTypes || [],
      confidence: input.panic.confidence || 0,
      evidence: input.panic.confidenceEvidence || [],
    });
  }

  if (input.restore?.found) {
    candidates.push({
      source: "restore",
      family: input.restore.family || "restore",
      section: input.restore.likelySections?.[0] || null,
      rails: input.restore.likelyRails || [],
      faultTypes: input.restore.likelyFaultTypes || [],
      confidence: input.restore.confidence || 0,
      evidence: input.restore.confidenceEvidence || [],
    });
  }

  if (input.current?.found) {
    candidates.push({
      source: "current",
      family: input.current.pattern || "current_pattern",
      section: input.current.likelyStages?.[0] || null,
      rails: [],
      faultTypes: input.current.likelyFaultTypes || [],
      confidence: input.current.confidence || 0,
      evidence: input.current.confidenceEvidence || [],
    });
  }

  if (!candidates.length) {
    return {
      found: false,
      confidence: 0,
      confidenceEvidence: ["no strong signal resolved"],
      conflict: false,
      conflictExplanation: [],
      primary: null,
      secondary: [],
      finalSection: null,
      finalRails: [],
      finalFaultTypes: [],
    };
  }

  const ranked = [...candidates].sort((a, b) => {
    const priorityDelta = (priorityOrder[b.source] || 0) - (priorityOrder[a.source] || 0);
    if (priorityDelta !== 0) {
      return priorityDelta;
    }

    return (b.confidence || 0) - (a.confidence || 0);
  });

  const primary = ranked[0];
  const secondary = ranked.slice(1);
  const sections = [...new Set(ranked.map((item) => item.section).filter(Boolean))];
  const conflict = sections.length > 1;
  const supportAverage = secondary.length
    ? Math.round(
        secondary.reduce((sum, item) => sum + Number(item.confidence || 0), 0) / secondary.length
      )
    : 0;
  const confidence = Math.max(
    Number(primary.confidence || 0),
    Math.min(95, Math.round(Number(primary.confidence || 0) * 0.75 + supportAverage * 0.25))
  );

  const conflictExplanation = conflict
    ? [
        `Primary kept from ${primary.source} because priority is panic > restore > current.`,
        ...ranked.map(
          (item) => `${item.source}: ${item.section || "unknown"} (${Number(item.confidence || 0)}%)`
        ),
      ]
    : secondary.length
    ? [
        `Primary kept from ${primary.source} because priority is panic > restore > current.`,
        ...secondary.map(
          (item) =>
            `Support from ${item.source}: ${item.section || "unknown"} (${Number(item.confidence || 0)}%)`
        ),
      ]
    : [];

  return {
    found: true,
    confidence,
    confidenceEvidence: [
      ...(primary.evidence || []),
      `primary signal: ${primary.source}`,
      ...secondary.map((item) => `secondary signal: ${item.source}`),
    ],
    conflict,
    conflictExplanation,
    primary,
    secondary,
    finalSection: primary.section || null,
    finalRails: Array.from(
      new Set([...(primary.rails || []), ...secondary.flatMap((item) => item.rails || [])])
    ),
    finalFaultTypes: Array.from(
      new Set([
        ...(primary.faultTypes || []),
        ...secondary.flatMap((item) => item.faultTypes || []),
      ])
    ),
  };
}
