export {};

type AuthResponse = {
  ok: boolean;
  token?: string;
  error?: string;
  user?: {
    email?: string;
    role?: string;
  } | null;
};

type SavedCase = {
  id: number;
  model: string;
  current: string;
  symptom: string;
  panicText: string;
  restoreText: string;
  section: string;
  rails: string[];
  confidence: number;
  source: string;
  replyText: string;
  evidence: string[];
  createdAt: string;
  updatedAt: string;
};

declare global {
  interface Window {
    voltosAPI: {
      login: (payload: { email: string; password: string }) => Promise<AuthResponse>;
      validateSession: (token: string | null) => Promise<AuthResponse>;
      logout: (token: string | null) => Promise<{ ok: boolean }>;
      runDiagnosis: (payload: {
        token?: string | null;
        model?: string;
        current?: string | number;
        text?: string;
        message?: string;
        panicText?: string;
        restoreText?: string;
        mediaType?: string;
        imageText?: string;
        conversationId?: string;
        phone?: string;
        technician?: string;
        symptom?: string;
      }) => Promise<any>;
      getCases: (token: string | null) => Promise<{ ok: boolean; cases: SavedCase[] }>;
      deleteCase: (payload: {
        token: string | null;
        id: number;
      }) => Promise<{ ok: boolean; cases: SavedCase[] }>;
    };
  }
}
