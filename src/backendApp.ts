import express from "express";
import cors from "cors";
import { createHash } from "node:crypto";
import { clearBackendSession, createBackendSession, getAdminCredentials } from "./backend/auth";
import { addMessage, upsertConversation } from "./backend/conversationRepository";
import { requireAuth } from "./backend/middleware";
import { loginLimiter, webhookLimiter } from "./backend/rateLimiter";
import { logger, requestLogger } from "./backend/logger";
import {
  validateBody,
  validateParams,
  loginSchema,
  webhookPayloadSchema,
  chatReplySchema,
  diagnosisRunSchema,
  conversationIdSchema,
} from "./backend/validators";
import {
  getChatThread,
  getDashboardState,
  normalizeWebhookPayload,
  processInboundMessage,
} from "./backend/whatsappService";
import runDiagnosisOrchestrator from "./services/orchestrator/diagnosisOrchestrator";
import { sendWhatsappText } from "./backend/whatsappClient";

export const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(requestLogger);

// Track last diagnosis timestamp for health reporting
let lastDiagnosisAt: string | null = null;

app.get("/health", (_req, res) => {
  let dbOk = false;
  let dbStats = { conversations: 0, messages: 0, memorySessions: 0 };
  try {
    const { getBackendDb } = require("./backend/db");
    const db = getBackendDb();
    const convCount = (db.prepare("SELECT COUNT(*) as c FROM conversations").get() as any)?.c || 0;
    const msgCount = (db.prepare("SELECT COUNT(*) as c FROM messages").get() as any)?.c || 0;
    const memCount = (db.prepare("SELECT COUNT(*) as c FROM conversation_memory").get() as any)?.c || 0;
    dbStats = { conversations: convCount, messages: msgCount, memorySessions: memCount };
    dbOk = true;
  } catch {
    dbOk = false;
  }

  const mem = process.memoryUsage();

  res.json({
    ok: true,
    service: "voltos-backend",
    version: "1.0.0",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: {
      ok: dbOk,
      ...dbStats,
    },
    memory: {
      rss: Math.round(mem.rss / 1024 / 1024),
      heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
      heapTotal: Math.round(mem.heapTotal / 1024 / 1024),
    },
    lastDiagnosisAt,
    whatsapp: {
      configured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    },
    openai: {
      configured: (process.env.OPENAI_API_KEY || "").trim().length > 10,
    },
  });
});

app.post("/auth/login", loginLimiter, validateBody(loginSchema), (req, res) => {
  const { email, password } = req.body;
  const admin = getAdminCredentials();
  if (
    String(email || "").trim().toLowerCase() !== admin.email.toLowerCase() ||
    createHash("sha256").update(String(password || "")).digest("hex") !== admin.passwordHash
  ) {
    logger.warn("Login failed", { email });
    res.status(401).json({ ok: false, error: "Invalid email or password" });
    return;
  }

  const session = createBackendSession(admin.email);
  logger.info("Login successful", { email: session.email });
  res.json({
    ok: true,
    token: session.token,
    user: { email: session.email, role: session.role },
  });
});

app.post("/auth/logout", requireAuth, (req, res) => {
  const raw = req.headers.authorization || "";
  const token = raw.startsWith("Bearer ") ? raw.slice(7).trim() : "";
  clearBackendSession(token);
  logger.info("Logout", { email: (req as any).session?.email });
  res.json({ ok: true });
});

app.get("/webhook", (req, res) => {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || "voltos-verify-token";
  if (
    req.query["hub.mode"] === "subscribe" &&
    req.query["hub.verify_token"] === verifyToken
  ) {
    logger.info("Webhook verified");
    res.status(200).send(String(req.query["hub.challenge"] || ""));
    return;
  }

  logger.warn("Webhook verification failed");
  res.status(403).send("verification_failed");
});

app.post("/webhook", webhookLimiter, validateBody(webhookPayloadSchema), async (req, res) => {
  try {
    const messages = normalizeWebhookPayload(req.body);
    const processed = [];

    for (const message of messages) {
      if (!message.phoneNumber) continue;
      logger.info("Processing inbound message", {
        phone: message.phoneNumber,
        type: message.messageType,
        hasMedia: Boolean(message.mediaId),
      });
      processed.push(await processInboundMessage(message));
    }

    if (processed.length) lastDiagnosisAt = new Date().toISOString();
    logger.info("Webhook batch complete", { count: processed.length });
    res.json({
      ok: true,
      processed: processed.length,
      replies: processed.map((item) => ({
        conversationId: item.conversationId,
        replyText: item.outbound.body,
        delivery: item.delivery,
      })),
    });
  } catch (error) {
    logger.error("Webhook processing failed", { error: error instanceof Error ? error.message : String(error), stack: error instanceof Error ? error.stack : undefined });
    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : "Webhook processing failed",
    });
  }
});

app.use("/api", requireAuth);

app.get("/api/dashboard/summary", (_req, res) => {
  res.json({
    ok: true,
    ...getDashboardState(),
  });
});

app.get("/api/chats", (_req, res) => {
  res.json({
    ok: true,
    ...getDashboardState(),
  });
});

app.get("/api/chats/:id/messages", validateParams(conversationIdSchema), (req, res) => {
  const conversationId = (req as any).validatedParams.id;

  res.json({
    ok: true,
    ...getChatThread(conversationId),
  });
});

app.post("/api/chats/:id/reply", validateParams(conversationIdSchema), validateBody(chatReplySchema), async (req, res) => {
  const conversationId = (req as any).validatedParams.id;
  const replyText = req.body.replyText;

  const thread = getChatThread(conversationId);
  if (!thread.conversation) {
    res.status(404).json({ ok: false, error: "Conversation not found" });
    return;
  }

  const outbound = addMessage({
    conversationId,
    direction: "outbound",
    messageType: "text",
    body: replyText,
    diagnosis: {
      manual: true,
    },
  });

  const delivery = await sendWhatsappText({
    to: thread.conversation.phoneNumber,
    body: replyText,
  });

  upsertConversation({
    phoneNumber: thread.conversation.phoneNumber,
    technicianName: thread.conversation.technicianName,
    language: thread.conversation.language,
    lastModelDetected: thread.conversation.lastModelDetected,
    lastIssueDetected: thread.conversation.lastIssueDetected,
    lastMessagePreview: replyText,
  });

  logger.info("Manual reply sent", { conversationId, phone: thread.conversation.phoneNumber });
  res.json({ ok: true, message: outbound, delivery });
});

app.post("/api/diagnosis/run", validateBody(diagnosisRunSchema), async (req, res) => {
  try {
    const diagnosis = await runDiagnosisOrchestrator(req.body);
    lastDiagnosisAt = new Date().toISOString();
    logger.info("Diagnosis API run", {
      model: diagnosis.processed?.model,
      confidence: diagnosis.confidence,
      source: diagnosis.fault?.source,
    });
    res.json(diagnosis);
  } catch (error) {
    logger.error("Diagnosis API failed", { error: error instanceof Error ? error.message : String(error), stack: error instanceof Error ? error.stack : undefined });
    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : "Diagnosis API failed",
    });
  }
});

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error("Unhandled backend error", { error: err instanceof Error ? err.message : String(err), stack: err instanceof Error ? err.stack : undefined });
  res.status(500).json({
    ok: false,
    error: err instanceof Error ? err.message : "Unhandled backend error",
  });
});
