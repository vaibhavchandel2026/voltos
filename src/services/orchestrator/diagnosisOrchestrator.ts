import { processInput } from "../intelligence/inputProcessor";
import { runCurrentPatternV2 } from "../intelligence/currentPatternV2";
import { runPanicIntelligenceV2 } from "../intelligence/panicIntelligenceV2";
import { runRestoreIntelligenceV2 } from "../intelligence/restoreIntelligenceV2";
import { buildReplyV2 } from "../intelligence/replyIntelligenceV2";
import { runFusionEngineV1 } from "../intelligence/fusionEngineV1";
import { detectBoardDamage } from "../intelligence/boardDamageDetector";
import { updateMemory } from "../intelligence/conversationMemory";
import { refineReply } from "../intelligence/replyRefiner";

type DiagnoseInput = {
  text?: string;
  message?: string;
  model?: string;
  current?: string | number;
  panicText?: string;
  restoreText?: string;
  mediaType?: string;
  imageText?: string;
  conversationId?: string;
  phone?: string;
  technician?: string;
  symptom?: string;
};

type FaultResult = {
  found: boolean;
  family: string | null;
  section: string | null;
  rails: string[];
  faultTypes: string[];
  source: "panic" | "restore" | "current" | "symptom" | "fusion" | "unknown";
  confidence: number;
  evidence: string[];
  conflict?: boolean;
  conflictExplanation?: string[];
  primary?: any;
  secondary?: any[];
};

type OrchestratorResult = {
  ok: boolean;
  parsed: any;
  processed: any;
  panic: any;
  restore: any;
  current: any;
  fusion: any;
  fault: FaultResult;
  confidence: number;
  replyText: string;
  replyMeta: {
    source: string;
    needsFollowup: boolean;
    evidence: string[];
  };
};

function normalizeText(input: DiagnoseInput): string {
  return (input.text || input.message || input.imageText || "").trim();
}

function normalizeCurrentValue(value: string | number | undefined): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value !== "string") {
    return null;
  }

  const cleaned = value.replace(/[^\d.]/g, "").trim();
  if (!cleaned) return null;

  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapStageToSection(stage: string | null | undefined): string | null {
  if (!stage) return null;

  const normalized = stage.trim().toUpperCase();

  const stageMap: Record<string, string> = {
    MAIN: "Main Input / Power Path",
    ALWAYS: "Always Domain / PMIC Base Rails",
    S4: "Early Boot Power Rails",
    S2: "Secondary Power Rails",
    S1: "Logic & Processing",
    LATE: "Late Boot / Peripheral Init",
    NAND: "NAND Flash",
    DISPLAY: "Display & Backlight",
    CHARGE: "Charging Section",
    AUDIO: "Audio Section",
    RF: "RF / Network Section",
  };

  return stageMap[normalized] || stage;
}

function pickBestSection(input: {
  fusion: any;
  fault: FaultResult;
  panicV2: any;
  restoreV2: any;
  currentV2: any;
}): string | null {
  return (
    input.fault.section ||
    input.fusion?.finalSection ||
    input.panicV2?.section ||
    input.panicV2?.likelySections?.[0] ||
    input.restoreV2?.section ||
    input.restoreV2?.likelySections?.[0] ||
    mapStageToSection(input.currentV2?.section) ||
    mapStageToSection(input.currentV2?.likelyStages?.[0]) ||
    null
  );
}

function pickBestRails(input: {
  fusion: any;
  fault: FaultResult;
  panicV2: any;
  restoreV2: any;
  currentV2: any;
}): string[] {
  return Array.from(
    new Set([
      ...(input.fault.rails || []),
      ...(input.fusion?.finalRails || []),
      ...(input.panicV2?.likelyRails || []),
      ...(input.restoreV2?.likelyRails || []),
    ])
  );
}

function buildFallbackReply(input: {
  processed: any;
  fault: FaultResult;
}): string {
  const { processed, fault } = input;

  if (!fault.found) {
    return [
      "Data abhi complete nahi hai.",
      "Please bhejo:",
      "- exact model",
      "- DC current reading",
      "- exact symptom (dead / restart / no display)",
      "- panic text ya restore error agar available ho",
    ].join("\n");
  }

  return [
    `Likely section: ${fault.section || "Need More Data"}`,
    `Source: ${fault.source}`,
    `Confidence: ${fault.confidence}%`,
    "",
    fault.rails.length ? "Check rails:" : "Check:",
    ...(fault.rails.length
      ? fault.rails.map((rail) => `- ${rail}`)
      : ["- related power rails", "- enable lines", "- clocks", "- connectors"]),
    "",
    processed?.model ? `Model: ${processed.model}` : "Model: not confirmed",
    ...(fault.conflict && fault.conflictExplanation?.length
      ? ["", "Conflict:", ...fault.conflictExplanation.map((x) => `- ${x}`)]
      : []),
  ].join("\n");
}

function buildFaultFromFusion(fusion: any): FaultResult {
  if (!fusion?.found) {
    return {
      found: false,
      family: null,
      section: null,
      rails: [],
      faultTypes: [],
      source: "unknown",
      confidence: Number(fusion?.confidence || 0),
      evidence: Array.isArray(fusion?.confidenceEvidence)
        ? fusion.confidenceEvidence
        : ["no strong signal resolved"],
      conflict: Boolean(fusion?.conflict),
      conflictExplanation: Array.isArray(fusion?.conflictExplanation)
        ? fusion.conflictExplanation
        : [],
      primary: fusion?.primary || null,
      secondary: Array.isArray(fusion?.secondary) ? fusion.secondary : [],
    };
  }

  return {
    found: true,
    family: fusion?.primary?.family || "fusion_match",
    section: fusion?.finalSection || fusion?.primary?.section || null,
    rails: Array.isArray(fusion?.finalRails) ? fusion.finalRails : [],
    faultTypes: Array.isArray(fusion?.finalFaultTypes) ? fusion.finalFaultTypes : [],
    source: "fusion",
    confidence: Number(fusion?.confidence || 0),
    evidence: Array.isArray(fusion?.confidenceEvidence) ? fusion.confidenceEvidence : [],
    conflict: Boolean(fusion?.conflict),
    conflictExplanation: Array.isArray(fusion?.conflictExplanation)
      ? fusion.conflictExplanation
      : [],
    primary: fusion?.primary || null,
    secondary: Array.isArray(fusion?.secondary) ? fusion.secondary : [],
  };
}

export async function runDiagnosisOrchestrator(
  input: DiagnoseInput
): Promise<OrchestratorResult> {
  const rawText = normalizeText(input);
  const currentValue = normalizeCurrentValue(input.current);

  const processed = await processInput({
    ...input,
    text: rawText,
    message: rawText,
    current: currentValue ?? input.current ?? null,
  } as any);

  // Board damage detection (early exit for board photo inputs)
  const boardDamage = detectBoardDamage({
    textHint: rawText,
    extractedText: input.imageText || "",
    model: processed.model,
  });

  if (boardDamage.detected && (input.mediaType === "image" || input.imageText)) {
    return {
      ok: true,
      parsed: processed,
      processed,
      panic: { found: false },
      restore: { found: false },
      current: { found: false },
      fusion: { found: false },
      fault: {
        found: true,
        family: boardDamage.damageTypes[0] || "board_damage",
        section: boardDamage.likelySections[0] || null,
        rails: boardDamage.likelyRails,
        faultTypes: boardDamage.damageTypes,
        source: "board_photo" as any,
        confidence: boardDamage.confidence,
        evidence: boardDamage.confidenceEvidence,
      },
      confidence: boardDamage.confidence,
      replyText: boardDamage.replyText,
      replyMeta: {
        source: "board_photo",
        needsFollowup: boardDamage.confidence < 55,
        evidence: boardDamage.confidenceEvidence,
      },
    } as any;
  }

  // Use merged panic/restore from memory (multi-message accumulation)
  const mergedPanicText = processed.panicText || input.panicText || rawText;
  const mergedRestoreText = processed.restoreText || input.restoreText || rawText;

  const panicV2 = await runPanicIntelligenceV2({
    processed,
    text: mergedPanicText,
    panicText: mergedPanicText,
  } as any);

  const restoreV2 = await runRestoreIntelligenceV2({
    processed,
    text: mergedRestoreText,
    restoreText: mergedRestoreText,
  } as any);

  const currentV2 = await runCurrentPatternV2({
    current: currentValue,
    currentBehavior: rawText,
  } as any);

  const fusion = await runFusionEngineV1({
    processed,
    panic: panicV2,
    restore: restoreV2,
    current: currentV2,
  });

  const fault = buildFaultFromFusion(fusion);

  const finalSection = pickBestSection({
    fusion,
    fault,
    panicV2,
    restoreV2,
    currentV2,
  });

  const finalRails = pickBestRails({
    fusion,
    fault,
    panicV2,
    restoreV2,
    currentV2,
  });

  const finalFault: FaultResult = {
    ...fault,
    section: finalSection,
    rails: finalRails,
  };

  const finalFusion = {
    ...fusion,
    finalSection,
    finalRails,
  };

  let replyText = "";

  try {
    const builtReply = await buildReplyV2({
      processed,
      panic: panicV2,
      restore: restoreV2,
      current: currentV2,
      fault: finalFault,
    } as any);

    if (typeof builtReply === "string") {
      replyText = builtReply;
    } else if (
      builtReply &&
      typeof builtReply === "object" &&
      "replyText" in builtReply &&
      typeof (builtReply as any).replyText === "string"
    ) {
      replyText = (builtReply as any).replyText;
    } else {
      replyText = buildFallbackReply({ processed, fault: finalFault });
    }
  } catch {
    replyText = buildFallbackReply({ processed, fault: finalFault });
  }

  // Refine reply with OpenAI (if API key is configured, otherwise passthrough)
  try {
    replyText = await refineReply({
      rawReply: replyText,
      model: processed.model,
      confidence: Number(finalFusion?.confidence || finalFault.confidence || 0),
      section: finalFault.section,
      source: finalFault.source,
    });
  } catch {
    // Refiner is best-effort, raw reply is already good
  }

  // Save diagnosis results back to memory for future messages
  const chatId = input.phone || input.conversationId || "local-session";
  try {
    updateMemory(chatId, {
      lastSection: finalFault.section || undefined,
      lastConfidence: Number(finalFusion?.confidence || finalFault.confidence || 0),
    });
  } catch {
    // Memory save is best-effort, don't break diagnosis
  }

  return {
    ok: true,
    parsed: processed,
    processed,
    panic: panicV2,
    restore: restoreV2,
    current: currentV2,
    fusion: finalFusion,
    fault: finalFault,
    confidence: Number(finalFusion?.confidence || finalFault.confidence || 0),
    replyText,
    replyMeta: {
      source: finalFault.source,
      needsFollowup:
        !finalFault.found || !finalFault.section || Number(finalFault.confidence || 0) < 55,
      evidence: finalFault.evidence || [],
    },
  };
}

export default runDiagnosisOrchestrator;