/**
 * Request Validation Schemas — Zod-based validation for all API route inputs.
 *
 * Every external-facing route validates its payload before processing.
 * Internal engine calls trust validated data from the route layer.
 */

import { z } from "zod";

// === Auth ===

export const loginSchema = z.object({
  email: z.string().min(1, "Email is required").max(256).trim(),
  password: z.string().min(1, "Password is required").max(256),
});

// === Webhook (Meta WhatsApp Cloud API format) ===

export const webhookPayloadSchema = z.union([
  // Meta format: entry[].changes[].value.messages[]
  z.object({
    object: z.literal("whatsapp_business_account").optional(),
    entry: z.array(z.any()).min(1),
  }),
  // Simple format (direct API / testing)
  z.object({
    phoneNumber: z.string().min(1).max(32),
    body: z.string().max(4096).optional(),
    text: z.string().max(4096).optional(),
    messageType: z.string().max(32).optional(),
    mediaId: z.string().max(128).optional(),
    mediaUrl: z.string().max(2048).optional(),
    imageText: z.string().max(8192).optional(),
    technicianName: z.string().max(128).optional(),
  }),
  // Empty payload — webhook should not crash
  z.object({}).strict(),
]);

// === Chat reply ===

export const chatReplySchema = z.object({
  replyText: z.string().min(1, "Reply text is required").max(4096).trim(),
});

// === Diagnosis run ===

export const diagnosisRunSchema = z.object({
  text: z.string().max(8192).optional(),
  message: z.string().max(8192).optional(),
  model: z.string().max(64).optional(),
  current: z.union([z.number(), z.string().max(32)]).optional(),
  panicText: z.string().max(16384).optional(),
  restoreText: z.string().max(16384).optional(),
  mediaType: z.string().max(32).optional(),
  imageText: z.string().max(16384).optional(),
  conversationId: z.string().max(64).optional(),
  phone: z.string().max(32).optional(),
  technician: z.string().max(128).optional(),
  symptom: z.string().max(4096).optional(),
}).passthrough();

// === Conversation ID param ===

export const conversationIdSchema = z.object({
  id: z.string().regex(/^\d+$/, "Conversation ID must be numeric").transform(Number),
});

// === Validation helper ===

import type { Request, Response, NextFunction } from "express";

/**
 * Express middleware factory: validates req.body against a zod schema.
 * On failure, returns 400 with structured error details.
 */
export function validateBody(schema: z.ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({
        ok: false,
        error: "Validation failed",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }
    req.body = result.data;
    next();
  };
}

/**
 * Validates req.params against a zod schema.
 */
export function validateParams(schema: z.ZodTypeAny) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      res.status(400).json({
        ok: false,
        error: "Invalid parameters",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }
    (req as any).validatedParams = result.data;
    next();
  };
}
