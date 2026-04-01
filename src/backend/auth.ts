import { createHash, randomUUID } from "node:crypto";
import { getBackendDb } from "./db";

export type BackendSession = {
  token: string;
  email: string;
  role: string;
};

function sha256(input: string) {
  return createHash("sha256").update(input).digest("hex");
}

export function getAdminCredentials() {
  return {
    email: process.env.VOLTOS_ADMIN_EMAIL || "admin@voltos.local",
    passwordHash: sha256(process.env.VOLTOS_ADMIN_PASSWORD || "voltos123"),
  };
}

export function createBackendSession(email: string): BackendSession {
  const token = randomUUID();
  const now = new Date().toISOString();
  getBackendDb()
    .prepare(
      `INSERT INTO auth_sessions (token, email, role, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(token, email, "admin", now, now);
  return { token, email, role: "admin" };
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function validateBackendSession(token: string | null | undefined): BackendSession | null {
  if (!token) return null;
  const row = getBackendDb()
    .prepare(`SELECT token, email, role, created_at FROM auth_sessions WHERE token = ?`)
    .get(token) as any;
  if (!row) return null;

  // Expire sessions older than 24h
  const created = new Date(row.created_at).getTime();
  if (Date.now() - created > SESSION_TTL_MS) {
    getBackendDb().prepare(`DELETE FROM auth_sessions WHERE token = ?`).run(token);
    return null;
  }

  getBackendDb()
    .prepare(`UPDATE auth_sessions SET last_seen_at = ? WHERE token = ?`)
    .run(new Date().toISOString(), token);
  return {
    token: String(row.token),
    email: String(row.email),
    role: String(row.role),
  };
}

export function clearBackendSession(token: string | null | undefined) {
  if (!token) return;
  getBackendDb().prepare(`DELETE FROM auth_sessions WHERE token = ?`).run(token);
}
