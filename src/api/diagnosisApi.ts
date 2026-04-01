import { apiFetch, authHeaders } from "./backendClient";

export type DiagnosisApiInput = {
  model: string;
  current: string;
  panicKeyword: string;
  symptom: string;
  restoreText?: string;
  token: string;
};

export type DiagnosisApiResponse = {
  ok?: boolean;
  confidence?: number;
  replyText?: string;
  fault?: {
    found?: boolean;
    section?: string | null;
    rails?: string[];
    source?: string;
  };
  fusion?: {
    finalSection?: string | null;
    finalRails?: string[];
  };
};

export async function runDiagnosis(
  payload: DiagnosisApiInput
): Promise<DiagnosisApiResponse> {
  return apiFetch<DiagnosisApiResponse>("/api/diagnosis/run", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(payload.token),
    },
    body: JSON.stringify({
      model: payload.model,
      current: payload.current,
      text: `${payload.model} ${payload.symptom} ${payload.panicKeyword} ${payload.restoreText || ""}`.trim(),
      message: `${payload.model} ${payload.symptom} ${payload.panicKeyword} ${payload.restoreText || ""}`.trim(),
      panicText: payload.panicKeyword,
      restoreText: payload.restoreText || "",
      symptom: payload.symptom,
    }),
  });
}
