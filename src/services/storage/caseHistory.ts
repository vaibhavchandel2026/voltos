const STORAGE_KEY = "voltos_case_history";

export type SavedCase = {
  id: number;
  timestamp: string;
  model: string;
  section: string;
  confidence: number;
  rails: string[];
  [key: string]: unknown;
};

export function saveCase(caseData: any) {
  const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

  const newCase = {
    id: Date.now(),
    timestamp: new Date().toISOString(),
    ...caseData,
  };

  existing.unshift(newCase); // latest on top

  localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
}

export function getCases() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

export function deleteCase(id: number) {
  const existing = getCases().filter((c: any) => c.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
}