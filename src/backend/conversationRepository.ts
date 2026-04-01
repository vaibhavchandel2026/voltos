import { getBackendDb } from "./db";

export type ConversationRecord = {
  id: number;
  phoneNumber: string;
  technicianName: string;
  language: string;
  lastModelDetected: string;
  lastIssueDetected: string;
  lastMessagePreview: string;
  createdAt: string;
  updatedAt: string;
};

export type MessageRecord = {
  id: number;
  conversationId: number;
  direction: "inbound" | "outbound";
  messageType: string;
  body: string;
  mediaUrl: string;
  imageText: string;
  diagnosis: any;
  createdAt: string;
};

function mapConversation(row: any): ConversationRecord {
  return {
    id: Number(row.id),
    phoneNumber: String(row.phone_number),
    technicianName: String(row.technician_name || ""),
    language: String(row.language || "hinglish"),
    lastModelDetected: String(row.last_model_detected || ""),
    lastIssueDetected: String(row.last_issue_detected || ""),
    lastMessagePreview: String(row.last_message_preview || ""),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapMessage(row: any): MessageRecord {
  let diagnosis = {};
  try {
    diagnosis = JSON.parse(String(row.diagnosis_json || "{}"));
  } catch {
    diagnosis = {};
  }

  return {
    id: Number(row.id),
    conversationId: Number(row.conversation_id),
    direction: row.direction === "outbound" ? "outbound" : "inbound",
    messageType: String(row.message_type || "text"),
    body: String(row.body || ""),
    mediaUrl: String(row.media_url || ""),
    imageText: String(row.image_text || ""),
    diagnosis,
    createdAt: String(row.created_at),
  };
}

export function upsertConversation(input: {
  phoneNumber: string;
  technicianName?: string;
  language?: string;
  lastModelDetected?: string;
  lastIssueDetected?: string;
  lastMessagePreview?: string;
}) {
  const now = new Date().toISOString();
  const phone = input.phoneNumber.trim();

  getBackendDb()
    .prepare(
      `INSERT INTO conversations (
         phone_number, technician_name, language, last_model_detected,
         last_issue_detected, last_message_preview, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(phone_number) DO UPDATE SET
         technician_name = excluded.technician_name,
         language = excluded.language,
         last_model_detected = excluded.last_model_detected,
         last_issue_detected = excluded.last_issue_detected,
         last_message_preview = excluded.last_message_preview,
         updated_at = excluded.updated_at`
    )
    .run(
      phone,
      input.technicianName || "",
      input.language || "hinglish",
      input.lastModelDetected || "",
      input.lastIssueDetected || "",
      input.lastMessagePreview || "",
      now,
      now
    );

  const row = getBackendDb()
    .prepare(`SELECT * FROM conversations WHERE phone_number = ?`)
    .get(phone);
  return mapConversation(row);
}

export function addMessage(input: {
  conversationId: number;
  direction: "inbound" | "outbound";
  messageType: string;
  body: string;
  mediaUrl?: string;
  imageText?: string;
  diagnosis?: any;
}) {
  const now = new Date().toISOString();
  const result = getBackendDb()
    .prepare(
      `INSERT INTO messages (
         conversation_id, direction, message_type, body, media_url, image_text, diagnosis_json, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.conversationId,
      input.direction,
      input.messageType,
      input.body,
      input.mediaUrl || "",
      input.imageText || "",
      JSON.stringify(input.diagnosis || {}),
      now
    );

  const row = getBackendDb()
    .prepare(`SELECT * FROM messages WHERE id = ?`)
    .get(Number(result.lastInsertRowid));
  return mapMessage(row);
}

export function listConversations() {
  return getBackendDb()
    .prepare(`SELECT * FROM conversations ORDER BY updated_at DESC, id DESC`)
    .all()
    .map(mapConversation);
}

export function getConversationMessages(conversationId: number) {
  return getBackendDb()
    .prepare(`SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, id ASC`)
    .all(conversationId)
    .map(mapMessage);
}

export function getConversationById(conversationId: number) {
  const row = getBackendDb()
    .prepare(`SELECT * FROM conversations WHERE id = ?`)
    .get(conversationId);
  return row ? mapConversation(row) : null;
}
