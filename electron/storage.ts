import { app } from "electron";
import { randomUUID, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

export type SessionRecord = { token: string; email: string; role: string };
export type StoredCaseRecord = {
  id: number;
  model: string;
  current: string;
  symptom: string;
  panicText: string;
  restoreText: string;
  section: string;
  rails: string[];
  confidence: number;
  source: string;
  replyText: string;
  evidence: string[];
  createdAt: string;
  updatedAt: string;
};

type SaveCaseInput = {
  model?: string | null;
  current?: string | number | null;
  symptom?: string | null;
  panicText?: string | null;
  restoreText?: string | null;
  section?: string | null;
  rails?: string[];
  confidence?: number | null;
  source?: string | null;
  replyText?: string | null;
  evidence?: string[];
};

let db: Database.Database | null = null;

function getDatabase() {
  if (db) return db;
  const userDataPath = app.getPath("userData");
  mkdirSync(userDataPath, { recursive: true });
  db = new Database(path.join(userDataPath, "voltos.sqlite"));
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.exec(
    "CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY,email TEXT NOT NULL,role TEXT NOT NULL,created_at TEXT NOT NULL,last_seen_at TEXT NOT NULL);" +
      "CREATE TABLE IF NOT EXISTS cases (id INTEGER PRIMARY KEY AUTOINCREMENT,fingerprint TEXT NOT NULL UNIQUE,model TEXT NOT NULL,current TEXT NOT NULL,symptom TEXT NOT NULL,panic_text TEXT NOT NULL,restore_text TEXT NOT NULL,section TEXT NOT NULL,rails_json TEXT NOT NULL,confidence INTEGER NOT NULL,source TEXT NOT NULL,reply_text TEXT NOT NULL,evidence_json TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);" +
      "CREATE INDEX IF NOT EXISTS idx_cases_created_at ON cases(created_at DESC);" +
      "CREATE INDEX IF NOT EXISTS idx_cases_section ON cases(section);"
  );
  return db;
}

const s = (value: unknown, fallback = "") =>
  typeof value === "string"
    ? value.trim()
    : typeof value === "number" && Number.isFinite(value)
    ? String(value)
    : fallback;

const a = (value: unknown) => {
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
};

const fp = (input: SaveCaseInput) =>
  createHash("sha256")
    .update(
      JSON.stringify({
        model: s(input.model, "Unknown Model").toLowerCase(),
        current: s(input.current),
        symptom: s(input.symptom).toLowerCase(),
        panicText: s(input.panicText).toLowerCase(),
        restoreText: s(input.restoreText).toLowerCase(),
      })
    )
    .digest("hex");

const mapCaseRow = (row: any): StoredCaseRecord => ({
  id: Number(row.id),
  model: s(row.model, "Unknown Model"),
  current: s(row.current),
  symptom: s(row.symptom),
  panicText: s(row.panic_text),
  restoreText: s(row.restore_text),
  section: s(row.section, "Need More Data"),
  rails: a(row.rails_json),
  confidence: Number(row.confidence || 0),
  source: s(row.source, "unknown"),
  replyText: s(row.reply_text),
  evidence: a(row.evidence_json),
  createdAt: s(row.created_at),
  updatedAt: s(row.updated_at),
});

export function createSession(email: string): SessionRecord {
  const token = randomUUID();
  const now = new Date().toISOString();
  getDatabase().prepare("INSERT INTO sessions (token,email,role,created_at,last_seen_at) VALUES (?,?,?,?,?)").run(token, email, "admin", now, now);
  return { token, email, role: "admin" };
}

export function validateSession(token: string | null | undefined): SessionRecord | null {
  if (!token) return null;
  const row = getDatabase().prepare("SELECT token,email,role FROM sessions WHERE token = ?").get(token);
  if (!row) return null;
  getDatabase().prepare("UPDATE sessions SET last_seen_at = ? WHERE token = ?").run(new Date().toISOString(), token);
  return { token: s(row.token), email: s(row.email), role: s(row.role, "admin") };
}

export function clearSession(token: string | null | undefined) {
  if (token) getDatabase().prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export function listCases(): StoredCaseRecord[] {
  return getDatabase()
    .prepare("SELECT id,model,current,symptom,panic_text,restore_text,section,rails_json,confidence,source,reply_text,evidence_json,created_at,updated_at FROM cases ORDER BY created_at DESC,id DESC")
    .all()
    .map(mapCaseRow);
}

export function saveCase(input: SaveCaseInput): StoredCaseRecord {
  const now = new Date().toISOString();
  const fingerprint = fp(input);
  getDatabase().prepare(
    "INSERT INTO cases (fingerprint,model,current,symptom,panic_text,restore_text,section,rails_json,confidence,source,reply_text,evidence_json,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) " +
      "ON CONFLICT(fingerprint) DO UPDATE SET section = excluded.section, rails_json = excluded.rails_json, confidence = excluded.confidence, source = excluded.source, reply_text = excluded.reply_text, evidence_json = excluded.evidence_json, updated_at = excluded.updated_at"
  ).run(
    fingerprint,
    s(input.model, "Unknown Model"),
    s(input.current),
    s(input.symptom),
    s(input.panicText),
    s(input.restoreText),
    s(input.section, "Need More Data"),
    JSON.stringify(Array.isArray(input.rails) ? input.rails : []),
    Math.max(0, Math.min(100, Number(input.confidence || 0))),
    s(input.source, "unknown"),
    s(input.replyText),
    JSON.stringify(Array.isArray(input.evidence) ? input.evidence : []),
    now,
    now
  );
  return mapCaseRow(
    getDatabase().prepare("SELECT id,model,current,symptom,panic_text,restore_text,section,rails_json,confidence,source,reply_text,evidence_json,created_at,updated_at FROM cases WHERE fingerprint = ?").get(fingerprint)
  );
}

export function deleteCase(id: number) {
  getDatabase().prepare("DELETE FROM cases WHERE id = ?").run(id);
}
