/**
 * OpenAI Reply Refiner
 *
 * Takes the raw structured diagnosis reply and refines it into
 * natural, technician-friendly Hinglish using ChatGPT.
 *
 * If OPENAI_API_KEY is not set, returns the raw reply unchanged (zero-cost fallback).
 */

type RefineInput = {
  rawReply: string;
  model?: string | null;
  confidence?: number;
  section?: string | null;
  source?: string;
};

let openaiAvailable: boolean | null = null;

function getApiKey(): string {
  return (process.env.OPENAI_API_KEY || "").trim();
}

function isEnabled(): boolean {
  if (openaiAvailable !== null) return openaiAvailable;
  openaiAvailable = getApiKey().length > 10;
  return openaiAvailable;
}

const SYSTEM_PROMPT = `You are a professional mobile repair technician assistant for iPhone motherboard-level diagnosis.

RULES:
- Keep the structured format (Model:, Likely Section:, Confidence:, Possible Causes:, Next Checks:)
- Make the language natural — use simple Hinglish where it helps (mix of Hindi + English)
- Keep it SHORT — max 12 lines
- Be practical and specific — technicians need actionable steps
- Do NOT add disclaimers, do NOT over-explain
- Do NOT change the diagnosis data (model, section, confidence, rails) — only improve readability
- If confidence is low, encourage sending more data
- Use "karo", "bhejo", "check karo" style naturally`;

export async function refineReply(input: RefineInput): Promise<string> {
  if (!isEnabled()) {
    return input.rawReply;
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getApiKey()}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Refine this diagnosis reply for a technician on WhatsApp. Keep the data intact, improve readability:\n\n${input.rawReply}`,
          },
        ],
        max_tokens: 400,
        temperature: 0.4,
      }),
    });

    if (!response.ok) {
      return input.rawReply;
    }

    const json: any = await response.json();
    const refined = json?.choices?.[0]?.message?.content?.trim();

    if (!refined || refined.length < 10) {
      return input.rawReply;
    }

    return refined;
  } catch {
    return input.rawReply;
  }
}
