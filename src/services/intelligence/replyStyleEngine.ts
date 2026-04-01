import { ReplyProfile } from "./replyProfiles";

/**
 * Maximum lines for "short" style replies (WhatsApp readability).
 * Technicians on WhatsApp scan quickly — short mode strips to essentials.
 */
const SHORT_MAX_LINES = 6;

/**
 * Maximum lines for "balanced" style — includes checks and context
 * without overwhelming the technician.
 */
const BALANCED_MAX_LINES = 12;

/**
 * Applies reply style formatting based on the technician's profile.
 *
 * - short: strips to essential lines only (model, section, top checks)
 * - balanced: keeps full diagnosis but trims verbose output
 * - detailed: appends safety reminder for component-level work
 */
export function applyReplyStyle(text: string | null | undefined, profile: ReplyProfile | null | undefined): string {
  if (!text || typeof text !== "string") return "";

  const lines = text.split("\n");

  if (!profile || !profile.style) {
    // No profile — return as-is, capped at balanced limit
    return lines.slice(0, BALANCED_MAX_LINES).join("\n");
  }

  if (profile.style === "short") {
    // Keep only the most critical lines: strip empty lines first, then cap
    const meaningful = lines.filter((line) => line.trim().length > 0);
    return meaningful.slice(0, SHORT_MAX_LINES).join("\n");
  }

  if (profile.style === "detailed") {
    const base = lines.slice(0, 20).join("\n");
    const suffix = profile.type === "beginner"
      ? "\n\n⚠️ Pehle multimeter se rail check karo, component directly mat change karo."
      : "\n\nNote: Measure carefully before replacing components.";
    return base + suffix;
  }

  // balanced: keep structured output within readable limit, preserve empty lines for formatting
  return lines.slice(0, BALANCED_MAX_LINES).join("\n");
}
