import { LEGACY_PENDING_ORDER_KEY } from "./pending-order";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const TOKEN_KEY = "bike-token";
const USER_KEY = "bike-user";

export type AuthUser = { id: number; name: string; email: string | null; role?: "CUSTOMER" | "STAFF" | "OWNER"; loyaltyPoints?: number; mustChangePassword?: boolean; mustChangePin?: boolean; staffCode?: string | null };

async function postAuth<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Không thể kết nối đến máy chủ. Vui lòng kiểm tra backend đang chạy tại cổng 3001 rồi thử lại.",
    );
  }

  let result: Record<string, unknown> = {};
  try {
    result = await response.json() as Record<string, unknown>;
  } catch {
    if (response.ok) throw new Error("Máy chủ trả về dữ liệu không hợp lệ.");
  }

  if (!response.ok) {
    const message = result.message;
    throw new Error(Array.isArray(message) ? message.join(". ") : typeof message === "string" ? message : "Yêu cầu không thành công.");
  }
  return result as T;
}

export function getToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY) ?? window.localStorage.getItem("brewlite-token");
}

export function getCurrentUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(USER_KEY) ?? window.sessionStorage.getItem(USER_KEY) ?? window.localStorage.getItem("brewlite-user");
    return stored ? JSON.parse(stored) as AuthUser : null;
  } catch {
    return null;
  }
}

function storeSession(result: { accessToken: string; user: AuthUser }, remember: boolean) {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(LEGACY_PENDING_ORDER_KEY);
  window.localStorage.removeItem("brewlite-token");
  window.localStorage.removeItem("brewlite-user");
  const storage = remember ? window.localStorage : window.sessionStorage;
  storage.setItem(TOKEN_KEY, result.accessToken);
  storage.setItem(USER_KEY, JSON.stringify(result.user));
  window.dispatchEvent(new Event("bike-auth-change"));
}

export async function signIn(email: string, password: string, remember = true) {
  const result = await postAuth<{ accessToken: string; user: AuthUser }>("/auth/login", { email, password });
  storeSession(result, remember);
  return result.user as AuthUser;
}

export async function signInStaff(staffCode: string, pin: string, remember = true) {
  const result = await postAuth<{ accessToken: string; user: AuthUser }>("/auth/staff-login", { staffCode, pin });
  storeSession(result, remember);
  return result.user;
}

export async function signUp(name: string, email: string, password: string) {
  return postAuth<AuthUser>("/auth/register", { name, email, password });
}

export async function requestPasswordReset(email: string) {
  return postAuth<{ message: string; resetToken?: string }>("/auth/forgot-password", { email });
}

export async function resetPassword(token: string, password: string) {
  return postAuth<{ message: string }>("/auth/reset-password", { token, password });
}

export async function fetchMe(): Promise<AuthUser | null> {
  const token = getToken();
  if (!token) return null;
  try {
    const response = await fetch(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return null;
    return (await response.json()) as AuthUser;
  } catch {
    return null;
  }
}

export function signOut() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(USER_KEY);
  window.sessionStorage.removeItem(LEGACY_PENDING_ORDER_KEY);
  window.localStorage.removeItem("brewlite-token");
  window.localStorage.removeItem("brewlite-user");
  window.dispatchEvent(new Event("bike-auth-change"));
}
