/**
 * Follow-up Question Engine
 *
 * Generates prioritized follow-up questions when diagnosis data is incomplete.
 * Questions are ordered by diagnostic value — the most impactful missing data
 * is asked first to minimize round-trips with the technician.
 *
 * Supports Hinglish (default for WhatsApp technicians) and English.
 */

type FollowupContext = {
  /** What data is currently missing */
  missing?: string[];
  /** Conversation context from memory */
  context?: {
    messageCount?: number;
    model?: string | null;
    current?: number | null;
    hasImage?: boolean;
    hasPanic?: boolean;
    language?: "hinglish" | "english";
  };
};

type FollowupQuestion = {
  field: string;
  priority: number;
  text: string;
};

/**
 * Priority ordering — lower number = asked first.
 * Based on diagnostic value: model identification unlocks the entire
 * schematic/rail lookup, current narrows to a power stage, symptoms
 * differentiate fault families, and panic/image are supplementary.
 */
const FIELD_PRIORITY: Record<string, number> = {
  model: 1,
  current: 2,
  symptoms: 3,
  panic: 4,
  image: 5,
};

const QUESTIONS_HINGLISH: Record<string, string> = {
  model: "Exact model confirm karo (example: iPhone 11 Pro, iPhone 14 Pro Max)",
  current: "DC power supply pe current reading kitna aa raha hai? (Amps mein batao)",
  symptoms: "Exact issue kya hai? (dead / restart loop / no display / no touch / charging issue)",
  panic: "Agar panic log ya error text dikha ho toh woh bhejo — screenshot bhi chalega",
  image: "Board ki photo bhejo — corrosion, burn marks, ya damage dikhega toh diagnosis better hoga",
};

const QUESTIONS_ENGLISH: Record<string, string> = {
  model: "Please confirm the exact model (e.g., iPhone 11 Pro, iPhone 14 Pro Max)",
  current: "What is the DC power supply current reading? (in Amps)",
  symptoms: "What is the exact issue? (dead / restart loop / no display / no touch / charging issue)",
  panic: "If you see any panic log or error text, please share it — screenshots work too",
  image: "Send a board photo — it helps detect corrosion, burn marks, or physical damage",
};

export function generateFollowup(input: FollowupContext): string[] {
  if (!input || !Array.isArray(input.missing) || input.missing.length === 0) {
    return [];
  }

  const lang = input.context?.language || "hinglish";
  const questionBank = lang === "english" ? QUESTIONS_ENGLISH : QUESTIONS_HINGLISH;
  const messageCount = input.context?.messageCount || 0;

  const questions: FollowupQuestion[] = [];

  for (const field of input.missing) {
    const normalizedField = field.toLowerCase().trim();
    const text = questionBank[normalizedField];
    if (!text) continue;

    questions.push({
      field: normalizedField,
      priority: FIELD_PRIORITY[normalizedField] ?? 99,
      text,
    });
  }

  // Sort by diagnostic priority
  questions.sort((a, b) => a.priority - b.priority);

  // After 3+ messages, be more direct — technician is already engaged
  if (messageCount >= 3 && questions.length > 2) {
    return questions.slice(0, 2).map((q) => q.text);
  }

  return questions.map((q) => q.text);
}
