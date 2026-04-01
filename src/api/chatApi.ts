import { apiFetch, authHeaders } from "./backendClient";

export type ChatSummary = {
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

export type ChatMessage = {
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

export async function getChats(token: string) {
  return apiFetch<{ ok: boolean; chats: ChatSummary[] }>("/api/chats", {
    headers: {
      ...authHeaders(token),
    },
  });
}

export async function getChatMessages(token: string, id: number) {
  return apiFetch<{ ok: boolean; conversation: ChatSummary; messages: ChatMessage[] }>(
    `/api/chats/${id}/messages`,
    {
      headers: {
        ...authHeaders(token),
      },
    }
  );
}

export async function sendManualReply(token: string, id: number, replyText: string) {
  return apiFetch<{ ok: boolean; message: ChatMessage; delivery?: any }>(`/api/chats/${id}/reply`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(token),
    },
    body: JSON.stringify({ replyText }),
  });
}
