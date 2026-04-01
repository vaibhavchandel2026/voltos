import { getBackendDb } from "../../backend/db";

export type Memory = {
  model?: string;
  current?: number;
  symptoms?: string[];
  panicText?: string;
  restoreText?: string;
  lastSection?: string;
  lastConfidence?: number;
  messageCount?: number;
};

// In-memory fallback for environments where SQLite is not available (e.g. frontend)
const fallbackStore: Record<string, Memory> = {};

function dbAvailable(): boolean {
  try {
    getBackendDb();
    return true;
  } catch {
    return false;
  }
}

export function getMemory(id: string): Memory {
  if (!id) return {};

  if (!dbAvailable()) {
    return fallbackStore[id] || {};
  }

  const db = getBackendDb();
  const row = db
    .prepare("SELECT * FROM conversation_memory WHERE phone_number = ?")
    .get(id) as any;

  if (!row) return {};

  let symptoms: string[] = [];
  try {
    symptoms = JSON.parse(row.symptoms || "[]");
  } catch {
    symptoms = [];
  }

  return {
    model: row.model || undefined,
    current: row.current_value ?? undefined,
    symptoms: symptoms.length ? symptoms : undefined,
    panicText: row.panic_text || undefined,
    restoreText: row.restore_text || undefined,
    lastSection: row.last_section || undefined,
    lastConfidence: row.last_confidence || undefined,
    messageCount: row.message_count || 0,
  };
}

export function updateMemory(id: string, update: Partial<Memory>) {
  if (!id) return;

  if (!dbAvailable()) {
    const existing = fallbackStore[id] || {};
    fallbackStore[id] = mergeMemory(existing, update);
    return;
  }

  const db = getBackendDb();
  const existing = getMemory(id);
  const merged = mergeMemory(existing, update);
  const now = new Date().toISOString();
  const messageCount = (existing.messageCount || 0) + 1;

  db.prepare(`
    INSERT INTO conversation_memory
      (phone_number, model, current_value, symptoms, panic_text, restore_text, last_section, last_confidence, message_count, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(phone_number) DO UPDATE SET
      model = CASE WHEN excluded.model != '' THEN excluded.model ELSE conversation_memory.model END,
      current_value = CASE WHEN excluded.current_value IS NOT NULL THEN excluded.current_value ELSE conversation_memory.current_value END,
      symptoms = CASE WHEN excluded.symptoms != '[]' THEN excluded.symptoms ELSE conversation_memory.symptoms END,
      panic_text = CASE WHEN excluded.panic_text != '' THEN excluded.panic_text ELSE conversation_memory.panic_text END,
      restore_text = CASE WHEN excluded.restore_text != '' THEN excluded.restore_text ELSE conversation_memory.restore_text END,
      last_section = CASE WHEN excluded.last_section != '' THEN excluded.last_section ELSE conversation_memory.last_section END,
      last_confidence = CASE WHEN excluded.last_confidence > 0 THEN excluded.last_confidence ELSE conversation_memory.last_confidence END,
      message_count = conversation_memory.message_count + 1,
      updated_at = excluded.updated_at
  `).run(
    id,
    merged.model || "",
    merged.current ?? null,
    JSON.stringify(merged.symptoms || []),
    merged.panicText || "",
    merged.restoreText || "",
    merged.lastSection || "",
    merged.lastConfidence || 0,
    messageCount,
    now,
  );
}

function mergeMemory(existing: Memory, update: Partial<Memory>): Memory {
  // Merge symptoms arrays (deduplicate)
  const existingSymptoms = existing.symptoms || [];
  const newSymptoms = update.symptoms || [];
  const mergedSymptoms = [...new Set([...existingSymptoms, ...newSymptoms])];

  // Merge panic text (append new keywords)
  const existingPanic = existing.panicText || "";
  const newPanic = update.panicText || "";
  const mergedPanic = existingPanic && newPanic && existingPanic !== newPanic
    ? `${existingPanic} ${newPanic}`
    : newPanic || existingPanic;

  // Merge restore text (append)
  const existingRestore = existing.restoreText || "";
  const newRestore = update.restoreText || "";
  const mergedRestore = existingRestore && newRestore && existingRestore !== newRestore
    ? `${existingRestore} ${newRestore}`
    : newRestore || existingRestore;

  return {
    // Latest non-empty value wins for model
    model: update.model || existing.model,
    // Latest non-null value wins for current
    current: update.current ?? existing.current,
    // Merged + deduplicated symptoms
    symptoms: mergedSymptoms.length ? mergedSymptoms : undefined,
    // Merged panic text
    panicText: mergedPanic || undefined,
    // Merged restore text
    restoreText: mergedRestore || undefined,
    // Latest values
    lastSection: update.lastSection || existing.lastSection,
    lastConfidence: update.lastConfidence ?? existing.lastConfidence,
    messageCount: existing.messageCount,
  };
}

export function clearMemory(id: string) {
  if (!id) return;

  if (!dbAvailable()) {
    delete fallbackStore[id];
    return;
  }

  getBackendDb()
    .prepare("DELETE FROM conversation_memory WHERE phone_number = ?")
    .run(id);
}
