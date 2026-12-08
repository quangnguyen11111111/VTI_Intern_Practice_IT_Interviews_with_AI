// Tác dụng: HTTP client dựa trên `fetch`: ghép `VITE_API_URL` + `/api/v1`, gắn Bearer token, tự
//   refresh khi 401 (gộp request refresh đồng thời), parse lỗi `{message, code, fieldErrors}` (message dịch
//   theo code và ngôn ngữ giao diện, F-13); hàm login/register/google/logout/password/profile.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: mọi file services/api/*Api.ts (hàm `request`) và các trang đăng nhập / hồ sơ.
 * Mỗi lời gọi: gắn access token → gặp 401 thì refreshSession (gộp nhiều request đang chờ vào MỘT lần refresh)
 * → thử lại request một lần → vẫn lỗi thì đăng xuất. Lỗi server được đổi thành ApiError { message, code, fieldErrors }.
 * → Server tương ứng: backend/src/services/auth/refresh-logout.ts (xoay vòng refresh token). Mục 3.3 trong tài liệu.
 */
import type { ApiError, AuthResponse, User } from './types';
import { clearSession, getAccessToken, hasSessionHint, setAccessToken, setSessionHint } from './session';
import { authBridge } from './authStore';
import { getLanguage } from '../i18n/languageStore';
import { localizeError } from '../i18n/errorMessages';

const configuredBase = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '');
const apiRoot = configuredBase.endsWith('/api/v1') ? configuredBase : `${configuredBase}/api/v1`;
const normalizePath = (path: string) => path.replace(/^\/+/, '');
const endpoint = (path: string) => `${apiRoot}/${normalizePath(path)}`;
// M7: refresh token di bang cookie HttpOnly. Header nay bao server dat / doc cookie thay vi body (va chong CSRF:
// header tuy chinh bat buoc preflight CORS). credentials 'include' de trinh duyet gui / nhan cookie khac cong (dev).
const COOKIE_TRANSPORT_HEADERS = { 'X-Refresh-Transport': 'cookie' } as const;
const AUTH_ENDPOINTS = new Set([
  'auth/register',
  'auth/login',
  'auth/google',
  'auth/refresh',
  'auth/logout',
  'auth/password/forgot',
  'auth/password/reset',
]);

let refreshPromise: Promise<AuthResponse> | null = null;

const invalidateSession = () => {
  clearSession();
  authBridge.clearAuth();
};

const parseError = async (response: Response): Promise<ApiError> => {
  const payload = await response.json().catch(() => ({}));
  const errors: Array<{ field?: string; message?: string }> = Array.isArray(payload?.errors)
    ? payload.errors
    : [];
  const fieldErrors = errors.reduce<Record<string, string>>((result, item) => {
    if (item.field && item.message) result[item.field] = item.message;
    return result;
  }, {});

  const serverMessage = typeof payload?.message === 'string' ? payload.message : undefined;
  const code = typeof payload?.code === 'string' ? payload.code : undefined;
  return {
    // F-13: message hien thi dich theo code va ngon ngu giao dien; serverMessage giu ban goc de dich lai neu can.
    message: localizeError(code, serverMessage, getLanguage()),
    serverMessage,
    code,
    fieldErrors: Object.keys(fieldErrors).length ? fieldErrors : undefined,
    status: response.status,
  };
};

const refresh = async (): Promise<AuthResponse> => {
  try {
    if (!hasSessionHint()) {
      throw {
        message: localizeError('AUTH_EXPIRED_REFRESH_TOKEN', undefined, getLanguage()),
        code: 'AUTH_EXPIRED_REFRESH_TOKEN',
        status: 401,
      } satisfies ApiError;
    }

    const response = await fetch(endpoint('auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...COOKIE_TRANSPORT_HEADERS },
      credentials: 'include',
      body: JSON.stringify({}),
    });
    if (!response.ok) throw await parseError(response);

    const result = (await response.json()) as { data: AuthResponse };
    setAccessToken(result.data.tokens.accessToken);
    setSessionHint(true);
    authBridge.setUser(result.data.user);
    return result.data;
  } catch (error) {
    invalidateSession();
    throw error;
  }
};

export const refreshSession = () => {
  if (!refreshPromise) {
    refreshPromise = refresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

export const authenticatedFetch = async (
  path: string,
  init: RequestInit = {},
  canRetry = true
): Promise<Response> => {
  const headers = new Headers(init.headers);
  const accessToken = getAccessToken();
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(endpoint(path), { ...init, headers });

  if (response.status === 401 && canRetry) {
    await refreshSession();
    return authenticatedFetch(path, init, false);
  }
  if (response.status === 401 && !canRetry) invalidateSession();
  return response;
};

export const request = async <T>(path: string, init: RequestInit = {}, canRetry = true): Promise<T> => {
  const normalizedPath = normalizePath(path);
  const method = (init.method ?? 'GET').toUpperCase();
  const noRefresh = AUTH_ENDPOINTS.has(normalizedPath.toLowerCase());
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const accessToken = getAccessToken();
  if (accessToken && !noRefresh) headers.set('Authorization', `Bearer ${accessToken}`);
  const isAuthEndpoint = normalizedPath.toLowerCase().startsWith('auth/');
  if (isAuthEndpoint) for (const [name, value] of Object.entries(COOKIE_TRANSPORT_HEADERS)) headers.set(name, value);

  const response = await fetch(endpoint(normalizedPath), {
    ...init,
    headers,
    ...(isAuthEndpoint ? { credentials: 'include' as const } : {}),
  });
  if (response.ok) {
    if (response.status === 204) return undefined as T;
    const body = (await response.json()) as { data?: T };
    return (body.data ?? body) as T;
  }

  if (response.status === 401 && canRetry && !noRefresh && method !== 'OPTIONS') {
    await refreshSession();
    return request<T>(normalizedPath, init, false);
  }

  if (response.status === 401 && !canRetry && !noRefresh) invalidateSession();
  throw await parseError(response);
};

export const login = (body: unknown) =>
  request<AuthResponse>('auth/login', { method: 'POST', body: JSON.stringify(body) });

export const googleLogin = (body: { credential: string }) =>
  request<AuthResponse>('auth/google', { method: 'POST', body: JSON.stringify(body) });

export const register = (body: unknown) =>
  request<AuthResponse>('auth/register', { method: 'POST', body: JSON.stringify(body) });

export const logout = async () => {
  try {
    if (hasSessionHint()) {
      // Server doc refresh token tu cookie HttpOnly va xoa cookie.
      await request<null>('auth/logout', { method: 'POST', body: JSON.stringify({}) });
    }
  } finally {
    invalidateSession();
  }
};

export const forgotPassword = (body: unknown) =>
  request<null>('auth/password/forgot', { method: 'POST', body: JSON.stringify(body) });

export const resetPassword = (body: unknown) =>
  request<null>('auth/password/reset', { method: 'POST', body: JSON.stringify(body) });

export const changePassword = (body: unknown) =>
  request<null>('auth/password', { method: 'PATCH', body: JSON.stringify(body) });

export const getProfile = () => request<User>('profile');

export const updateProfile = (body: unknown) =>
  request<User>('profile', { method: 'PATCH', body: JSON.stringify(body) });

export const setCvConsent = (granted: boolean) =>
  request<User>('profile/cv-consent', { method: 'POST', body: JSON.stringify({ granted }) });

// M3: xoa tai khoan. Server da xoa refresh token; o day chi don phien phia trinh duyet.
export const deleteAccount = (body: { password?: string; confirmation?: string }) =>
  request<{ deleted: Record<string, number> }>('profile', { method: 'DELETE', body: JSON.stringify(body) });

export const clearLocalSession = () => invalidateSession();
