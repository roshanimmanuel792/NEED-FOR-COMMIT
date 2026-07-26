import { authHeaders, clearToken, getToken } from "../auth/session";

const API = import.meta.env.VITE_API_URL || "/api/v1";

export interface PlayerProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  developerLevel: number;
  githubConnected: boolean;
  isDemo: boolean;
}

export interface AuthStatus {
  configured: boolean;
  callbackUrl: string | null;
}

async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      `Bad API response (${res.status}). Expected JSON from ${API}. Rebuild web container.`,
    );
  }
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  const res = await fetch(`${API}/auth/status`);
  const body = await readJson<{
    success: boolean;
    data?: AuthStatus;
    error?: { message: string };
  }>(res);
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "Auth status failed");
  }
  return body.data;
}

export async function fetchMe(): Promise<PlayerProfile> {
  const res = await fetch(`${API}/me`, { headers: authHeaders() });
  const body = await readJson<{
    success: boolean;
    data?: PlayerProfile;
    error?: { message: string };
  }>(res);
  if (!body.success || !body.data) {
    throw new Error(body.error?.message ?? "Profile request failed");
  }
  return body.data;
}

export async function logout(): Promise<void> {
  // Call API while Bearer token still present, then drop local session
  try {
    await fetch(`${API}/auth/logout`, {
      method: "POST",
      headers: {
        ...authHeaders(),
        "Content-Type": "application/json",
      },
    });
  } catch {
    // Local sign-out must still succeed offline
  }
  clearToken();
}

export function githubLoginUrl(): string {
  return `${API}/auth/github`;
}

export function captureTokenFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const authError = params.get("authError");
  if (authError) {
    throw new Error(decodeURIComponent(authError));
  }
  if (token) {
    const url = new URL(window.location.href);
    url.searchParams.delete("token");
    window.history.replaceState({}, "", url.pathname);
    return token;
  }
  return getToken();
}
