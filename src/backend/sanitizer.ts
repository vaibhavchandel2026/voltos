/**
 * Input Sanitizer — cleans OCR text, WhatsApp messages, and user inputs
 * before they enter the diagnosis pipeline.
 *
 * Goals:
 * - Strip control characters that could break display/logging
 * - Normalize whitespace (collapse runs, trim)
 * - Remove null bytes (common in OCR output from corrupted images)
 * - Cap length to prevent memory abuse from oversized payloads
 * - Preserve diagnostic content (panic codes, error numbers, model names)
 */

/** Maximum length for a single text field entering the diagnosis pipeline */
const MAX_TEXT_LENGTH = 16384;

/** Maximum length for a phone number */
const MAX_PHONE_LENGTH = 32;

/**
 * Strips characters that have no diagnostic value and could cause issues:
 * - Null bytes (\x00)
 * - Non-printable control chars (except \n, \r, \t which OCR may produce)
 * - Excessive whitespace collapsed to single spaces
 * - Leading/trailing whitespace removed
 */
export function sanitizeText(input: unknown, maxLength = MAX_TEXT_LENGTH): string {
  if (typeof input !== "string") return "";

  return input
    // Remove null bytes
    .replace(/\x00/g, "")
    // Remove non-printable control chars except newline, carriage return, tab
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    // Collapse runs of whitespace (spaces/tabs) on the same line
    .replace(/[^\S\n]+/g, " ")
    // Collapse 3+ consecutive newlines to 2
    .replace(/\n{3,}/g, "\n\n")
    // Trim
    .trim()
    // Cap length
    .slice(0, maxLength);
}

/**
 * Sanitizes a phone number: digits and leading + only.
 */
export function sanitizePhone(input: unknown): string {
  if (typeof input !== "string") return "";
  return input.replace(/[^\d+]/g, "").slice(0, MAX_PHONE_LENGTH);
}

/**
 * Sanitizes an entire inbound message object in-place.
 * Call this at the webhook boundary before any processing.
 */
export function sanitizeInboundMessage(msg: Record<string, any>): void {
  if (typeof msg.body === "string") msg.body = sanitizeText(msg.body);
  if (typeof msg.text === "string") msg.text = sanitizeText(msg.text);
  if (typeof msg.imageText === "string") msg.imageText = sanitizeText(msg.imageText);
  if (typeof msg.panicText === "string") msg.panicText = sanitizeText(msg.panicText);
  if (typeof msg.restoreText === "string") msg.restoreText = sanitizeText(msg.restoreText);
  if (typeof msg.symptom === "string") msg.symptom = sanitizeText(msg.symptom, 4096);
  if (typeof msg.phoneNumber === "string") msg.phoneNumber = sanitizePhone(msg.phoneNumber);
  if (typeof msg.technicianName === "string") msg.technicianName = sanitizeText(msg.technicianName, 128);
  if (typeof msg.model === "string") msg.model = sanitizeText(msg.model, 64);
}
