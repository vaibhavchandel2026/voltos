import { detectModel } from "./modelAlias";
import { normalizeHinglish } from "./hinglishDictionary";
import { checkMissingData, buildFollowUpQuestions } from "./missingDataGate";
import { getMemory, updateMemory } from "./conversationMemory";

function normalizeCurrent(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function extractCurrentFromText(text: string): number | null {
  const contextMatch = text.match(/(?:current|amp|reading)\s*(?:=|:|-|–)?\s*(\d+(?:\.\d+)?)/i);
  const decimalMatch = text.match(/\b(0\.\d+)\s*a?\b/i);
  const match = contextMatch || decimalMatch;
  return match ? Number(match[1]) : null;
}

export async function processInput(inbound: any) {
  const text = `${inbound.text || inbound.message || ""} ${inbound.symptom || ""}`.trim();
  const chatId = inbound.from || inbound.conversationId || inbound.phone || "local-session";
  const memory = getMemory(chatId);

  // Model: explicit > detected from text > remembered from previous messages
  const explicitModel = typeof inbound.model === "string" ? inbound.model.trim() : "";
  const detectedModel = explicitModel || detectModel(text) || memory.model || null;

  // Symptoms: current message + remembered
  const currentSymptoms = normalizeHinglish(text);
  const mergedSymptoms = [...new Set([...currentSymptoms, ...(memory.symptoms || [])])];

  // Current: explicit > extracted from text > remembered
  const currentFromText = extractCurrentFromText(text);
  const current = normalizeCurrent(inbound.current) ?? currentFromText ?? memory.current ?? null;

  // Panic: current message + remembered
  const inboundPanic = (inbound.panicText || "").trim();
  const mergedPanic = inboundPanic || memory.panicText || "";

  // Restore: current message + remembered
  const inboundRestore = (inbound.restoreText || "").trim();
  const mergedRestore = inboundRestore || memory.restoreText || "";

  // Save everything to persistent memory
  updateMemory(chatId, {
    model: detectedModel || undefined,
    current: current ?? undefined,
    symptoms: mergedSymptoms.length ? mergedSymptoms : undefined,
    panicText: inboundPanic || undefined,
    restoreText: inboundRestore || undefined,
  });

  const gate = checkMissingData({
    model: detectedModel,
    current,
    symptoms: mergedSymptoms,
    hasImage: Boolean(inbound.imageText),
    hasPanic: Boolean(mergedPanic),
  });

  return {
    type: gate.enoughData ? "diagnosis_ready" : "followup",
    model: detectedModel,
    current,
    symptoms: mergedSymptoms,
    panicText: mergedPanic,
    restoreText: mergedRestore,
    gate,
    questions: gate.enoughData ? [] : buildFollowUpQuestions(gate.missing),
    memory: getMemory(chatId),
    messageCount: memory.messageCount || 0,
  };
}
