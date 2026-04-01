import { apiFetch, authHeaders } from "./backendClient";

type LoginResponse = {
  ok: boolean;
  token: string;
  error?: string;
  user?: {
    email?: string;
    role?: string;
  };
};

export async function login(email: string, password: string): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export async function logout(token: string) {
  return apiFetch<{ ok: boolean }>("/auth/logout", {
    method: "POST",
    headers: {
      ...authHeaders(token),
    },
  });
}
