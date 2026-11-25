// Tác dụng: Chuyển refresh token qua cookie HttpOnly (M7): trình duyệt gửi header `X-Refresh-Transport: cookie`
//   thì server đặt token vào cookie (JS không đọc được) và bỏ token khỏi body; refresh/logout đọc lại từ cookie.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: routes/auth.route.ts (useRefreshCookie trước validate ở /refresh, /logout) và
 *   controllers/auth.controller.ts (deliverAuthResult sau đăng ký / đăng nhập / Google / refresh, clear khi logout).
 * Vì sao cần header riêng:
 *   - Tương thích: client không phải trình duyệt (test, script) không gửi header → vẫn nhận / gửi token trong body.
 *   - Chống CSRF: header tuỳ chỉnh bắt trình duyệt gửi preflight CORS, origin lạ bị CORS chặn; thêm SameSite=Strict.
 *     Cookie chỉ được đọc khi request CÓ header này, nên form từ site khác không dùng được cookie.
 * Cookie: HttpOnly, SameSite=Strict, Path=/api/v1/auth (chỉ gửi kèm request xác thực), Secure khi production,
 *   hết hạn theo `exp` của chính refresh token.
 */
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env';

export const REFRESH_COOKIE_NAME = 'me_refresh_token';
export const REFRESH_TRANSPORT_HEADER = 'x-refresh-transport';
const COOKIE_PATH = '/api/v1/auth';

export const wantsCookieTransport = (req: Request): boolean =>
  String(req.headers[REFRESH_TRANSPORT_HEADER] ?? '').toLowerCase() === 'cookie';

// Doc cookie tu header Cookie (khong them thu vien cookie-parser).
export function readRefreshCookie(req: Request): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== REFRESH_COOKIE_NAME) continue;
    try {
      const value = decodeURIComponent(part.slice(index + 1).trim());
      return value || null;
    } catch {
      return null;
    }
  }
  return null;
}

const baseOptions = () => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: getEnv().NODE_ENV === 'production',
  path: COOKIE_PATH,
});

export function setRefreshCookie(res: Response, refreshToken: string): void {
  const decoded = jwt.decode(refreshToken) as { exp?: number } | null;
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseOptions(),
    ...(decoded?.exp ? { expires: new Date(decoded.exp * 1000) } : {}),
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, baseOptions());
}

// Truoc validate o /refresh va /logout: che do cookie + body khong co token -> lay token tu cookie.
export function useRefreshCookie(req: Request, _res: Response, next: NextFunction): void {
  if (wantsCookieTransport(req)) {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (body.refreshToken === undefined) {
      const fromCookie = readRefreshCookie(req);
      if (fromCookie) body.refreshToken = fromCookie;
    }
    req.body = body;
  }
  next();
}

// Sau khi cap token: che do cookie -> dat cookie va bo refreshToken khoi body tra ve.
export function deliverAuthResult<T extends { tokens: { refreshToken?: string } }>(req: Request, res: Response, result: T): T {
  if (!wantsCookieTransport(req) || !result.tokens.refreshToken) return result;
  setRefreshCookie(res, result.tokens.refreshToken);
  const { refreshToken: _omit, ...tokens } = result.tokens;
  return { ...result, tokens } as T;
}
