export function checkMissingData(input: {
  model?: string | null;
  current?: number | null;
  symptoms?: string[];
  hasImage?: boolean;
  hasPanic?: boolean;
}) {
  const missing: string[] = [];

  if (!input.model) missing.push("model");
  if (input.current === undefined || input.current === null) missing.push("current");
  if (!input.symptoms?.length) missing.push("symptoms");

  const enoughData = missing.length <= 1;

  return {
    enoughData,
    missing
  };
}

export function buildFollowUpQuestions(missing: string[]) {
  const questions: string[] = [];

  if (missing.includes("model")) {
    questions.push("Model confirm karo (example: iPhone 11 Pro)");
  }

  if (missing.includes("current")) {
    questions.push("DC current reading kitna aa raha hai?");
  }

  if (missing.includes("symptoms")) {
    questions.push("Exact issue kya hai? (dead / restart / no display)");
  }

  return questions;
}
