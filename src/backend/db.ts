import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

let db: Database.Database | null = null;

function getDbPath() {
  const targetDir = path.join(process.cwd(), "data");
  mkdirSync(targetDir, { recursive: true });
  return path.join(targetDir, "voltos-backend.sqlite");
}

export function getBackendDb() {
  if (db) return db;

  db = new Database(getDbPath());
  db.pragma("journal_mode = WAL");
  db.pragma("synchronous = NORMAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS auth_sessions (
      token TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone_number TEXT NOT NULL UNIQUE,
      technician_name TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'hinglish',
      last_model_detected TEXT NOT NULL DEFAULT '',
      last_issue_detected TEXT NOT NULL DEFAULT '',
      last_message_preview TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      direction TEXT NOT NULL,
      message_type TEXT NOT NULL,
      body TEXT NOT NULL,
      media_url TEXT NOT NULL DEFAULT '',
      image_text TEXT NOT NULL DEFAULT '',
      diagnosis_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at DESC);

    CREATE TABLE IF NOT EXISTS conversation_memory (
      phone_number TEXT PRIMARY KEY,
      model TEXT NOT NULL DEFAULT '',
      current_value REAL,
      symptoms TEXT NOT NULL DEFAULT '[]',
      panic_text TEXT NOT NULL DEFAULT '',
      restore_text TEXT NOT NULL DEFAULT '',
      last_section TEXT NOT NULL DEFAULT '',
      last_confidence REAL NOT NULL DEFAULT 0,
      message_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
  `);

  return db;
}
