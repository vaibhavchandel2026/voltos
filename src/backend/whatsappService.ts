import runDiagnosisOrchestrator from "../services/orchestrator/diagnosisOrchestrator";
import {
  addMessage,
  getConversationById,
  getConversationMessages,
  listConversations,
  upsertConversation,
} from "./conversationRepository";
import { downloadWhatsappMedia } from "./mediaService";
import { sendWhatsappText } from "./whatsappClient";
import { sanitizeInboundMessage } from "./sanitizer";
import { logger } from "./logger";

export type NormalizedInboundMessage = {
  phoneNumber: string;
  technicianName?: string;
  messageType: string;
  body: string;
  mediaUrl?: string;
  mediaId?: string;
  imageText?: string;
};

function safeString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeWebhookPayload(payload: any): NormalizedInboundMessage[] {
  const metaMessages = payload?.entry?.flatMap((entry: any) =>
    (entry?.changes || []).flatMap((change: any) => change?.value?.messages || [])
  );

  if (Array.isArray(metaMessages) && metaMessages.length) {
    return metaMessages.map((message: any) => ({
      phoneNumber: safeString(message.from),
      technicianName: safeString(payload?.entry?.[0]?.changes?.[0]?.value?.contacts?.[0]?.profile?.name),
      messageType: safeString(message.type || "text") || "text",
      body:
        safeString(message?.text?.body) ||
        safeString(message?.image?.caption) ||
        safeString(message?.document?.caption),
      mediaId:
        safeString(message?.image?.id) ||
        safeString(message?.document?.id) ||
        safeString(message?.video?.id),
      mediaUrl: "",
      imageText: safeString(message?.imageText || ""),
    }));
  }

  if (payload?.phoneNumber) {
    return [
      {
        phoneNumber: safeString(payload.phoneNumber),
        technicianName: safeString(payload.technicianName),
        messageType: safeString(payload.messageType || "text") || "text",
        body: safeString(payload.body || payload.text),
        mediaUrl: safeString(payload.mediaUrl),
        mediaId: safeString(payload.mediaId),
        imageText: safeString(payload.imageText),
      },
    ];
  }

  return [];
}

export async function processInboundMessage(message: NormalizedInboundMessage) {
  // Sanitize all text fields at the boundary before any processing
  sanitizeInboundMessage(message as any);

  const media =
    message.mediaId && !message.imageText
      ? await downloadWhatsappMedia(message.mediaId)
      : null;
  const mergedImageText = message.imageText || media?.ocrText || "";
  const mergedBody = [message.body, mergedImageText].filter(Boolean).join("\n").trim();

  const conversation = upsertConversation({
    phoneNumber: message.phoneNumber,
    technicianName: message.technicianName,
    lastIssueDetected: mergedBody || message.messageType,
    lastMessagePreview: mergedBody || media?.error || message.mediaId || message.messageType,
  });

  const inbound = addMessage({
    conversationId: conversation.id,
    direction: "inbound",
    messageType: message.messageType,
    body: mergedBody || "",
    mediaUrl: media?.localPath || message.mediaUrl,
    imageText: mergedImageText,
    diagnosis: media?.usedFallback
      ? {
          mediaFallback: true,
          mediaError: media.error || "OCR fallback used",
        }
      : undefined,
  });

  const diagnosis = await runDiagnosisOrchestrator({
    text: mergedBody,
    message: mergedBody,
    imageText: mergedImageText,
    mediaType: message.messageType,
    phone: message.phoneNumber,
    conversationId: String(conversation.id),
  });

  const replyText =
    diagnosis?.replyText?.trim() ||
      "Model: Unknown Model\nLikely Section: Need More Data\nConfidence: 0%\n\nPossible Causes:\n- Weak input\n\nNext Checks:\n- Send exact model\n- Send current reading";

  const sendResult = await sendWhatsappText({
    to: message.phoneNumber,
    body: replyText,
  });

  const outbound = addMessage({
    conversationId: conversation.id,
    direction: "outbound",
    messageType: "text",
    body: replyText,
    diagnosis: {
      ...diagnosis,
      delivery: sendResult,
      media: media || null,
    },
  });

  upsertConversation({
    phoneNumber: message.phoneNumber,
    technicianName: message.technicianName,
    language: "hinglish",
    lastModelDetected: diagnosis?.processed?.model || "",
    lastIssueDetected: mergedBody,
    lastMessagePreview: replyText,
  });

  return {
    conversationId: conversation.id,
    inbound,
    outbound,
    diagnosis,
    delivery: sendResult,
    media,
  };
}

export function getDashboardState() {
  return {
    chats: listConversations(),
  };
}

export function getChatThread(conversationId: number) {
  return {
    conversation: getConversationById(conversationId),
    messages: getConversationMessages(conversationId),
  };
}
