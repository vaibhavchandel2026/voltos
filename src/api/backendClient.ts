const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:3001").replace(/\/$/, "");

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error((data && data.error) || `Request failed: ${response.status}`);
  }

  return data as T;
}

export function authHeaders(token?: string | null) {
  return token
    ? {
        Authorization: `Bearer ${token}`,
      }
    : {};
}
