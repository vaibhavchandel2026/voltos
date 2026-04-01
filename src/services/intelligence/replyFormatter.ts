export function formatReply(data: {
  model?: string | null;
  section?: string;
  rails?: string[];
  confidence?: number;
  causes?: string[];
  nextChecks?: string[];
}) {
  return [
    data.model ? `Model: ${data.model}` : null,
    data.section ? `Likely Section: ${data.section}` : null,
    data.rails?.length ? `Rails: ${data.rails.join(", ")}` : null,
    data.confidence ? `Confidence: ${data.confidence}%` : null,
    "",
    data.causes?.length ? "Possible Causes:" : null,
    ...(data.causes || []).map(c => `- ${c}`),
    "",
    data.nextChecks?.length ? "Next Checks:" : null,
    ...(data.nextChecks || []).map(c => `- ${c}`)
  ].filter(Boolean).join("\n");
}