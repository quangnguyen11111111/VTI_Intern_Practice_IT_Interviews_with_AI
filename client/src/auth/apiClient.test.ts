// Tác dụng: Kiểm thử apiClient: gắn token, tự refresh khi 401, xử lý lỗi.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authenticatedFetch, googleLogin, login, logout, request } from './apiClient';
import { setAccessToken, setSessionHint, getAccessToken, hasSessionHint } from './session';
import { useAuthStore } from './authStore';
import { useLanguageStore } from '../i18n/languageStore';

const user = { id: '1', email: 'a@example.com', fullName: 'A', role: 'CANDIDATE' as const, status: 'ACTIVE' as const, createdAt: '' };
const ok = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } });
const unauthorized = () => new Response(JSON.stringify({ message: 'no', code: 'AUTH_UNAUTHORIZED' }), { status: 401 });

describe('api client auth boundaries', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    setAccessToken('old');
    setSessionHint(true);
    useAuthStore.setState({ user, bootstrapStatus: 'ready' });
  });

  it('single-flights refresh and retries each original request exactly once', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(async () => unauthorized())
      .mockImplementationOnce(async () => unauthorized())
      .mockImplementationOnce(async () => ok({ user, tokens: { accessToken: 'new', refreshToken: 'next' } }))
      .mockImplementationOnce(async () => ok({ answer: 1 }))
      .mockImplementationOnce(async () => ok({ answer: 2 }));

    await expect(Promise.all([request('questions'), request('profile')])).resolves.toHaveLength(2);

    const urls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(urls.filter((url) => url.endsWith('/auth/refresh'))).toHaveLength(1);
    expect(urls.filter((url) => url.endsWith('/questions'))).toHaveLength(2);
    expect(urls.filter((url) => url.endsWith('/profile'))).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect((fetchMock.mock.calls[3][1]?.headers as Headers).get('Authorization')).toBe('Bearer new');
    expect((fetchMock.mock.calls[4][1]?.headers as Headers).get('Authorization')).toBe('Bearer new');
  });

  it('clears both tokens and Zustand user when refresh fails', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(async () => unauthorized())
      .mockImplementationOnce(async () => unauthorized());

    await expect(request('questions')).rejects.toBeTruthy();
    expect(getAccessToken()).toBeNull();
    expect(hasSessionHint()).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('never refreshes register, login, google, refresh, or logout requests', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => unauthorized());
    for (const path of ['auth/register', 'auth/login', 'auth/google', 'auth/refresh', 'auth/logout']) {
      await expect(request(path, { method: 'POST' })).rejects.toBeTruthy();
    }

    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock.mock.calls.map(([url]) => new URL(String(url), 'http://test.local').pathname)).toEqual([
      '/api/v1/auth/register',
      '/api/v1/auth/login',
      '/api/v1/auth/google',
      '/api/v1/auth/refresh',
      '/api/v1/auth/logout',
    ]);
    for (const [, init] of fetchMock.mock.calls) {
      expect((init?.headers as Headers).has('Authorization')).toBe(false);
    }
  });

  it('posts credential to /auth/google without sending bearer token', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      ok({ user, tokens: { accessToken: 'ga', refreshToken: 'gr' } })
    );

    const result = await googleLogin({ credential: 'google-id-token' });
    expect(result.tokens.accessToken).toBe('ga');

    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain('/api/v1/auth/google');
    expect(JSON.parse((init?.body as string) ?? '{}')).toEqual({ credential: 'google-id-token' });
    expect((init?.headers as Headers).has('Authorization')).toBe(false);
  });

  it('clears local auth state even when backend logout fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      success: false,
      message: 'Phiên đăng nhập không tồn tại',
      code: 'AUTH_INVALID_REFRESH_TOKEN',
    }), { status: 401 }));

    await expect(logout()).rejects.toBeTruthy();
    expect(getAccessToken()).toBeNull();
    expect(hasSessionHint()).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('M7: refresh gửi qua cookie (header X-Refresh-Transport, credentials include, body không có token)', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(async () => unauthorized())
      .mockImplementationOnce(async () => ok({ user, tokens: { accessToken: 'new' } }))
      .mockImplementationOnce(async () => ok({ answer: 1 }));

    await request('questions');
    const [url, init] = fetchMock.mock.calls[1];
    expect(String(url)).toContain('/auth/refresh');
    expect(init?.credentials).toBe('include');
    expect((init?.headers as Record<string, string>)['X-Refresh-Transport']).toBe('cookie');
    expect(JSON.parse(String(init?.body))).toEqual({});
    expect(getAccessToken()).toBe('new');
    expect(hasSessionHint()).toBe(true);
    // Khong con refresh token nao trong sessionStorage.
    expect(Object.keys(window.sessionStorage)).toEqual(['ME_ai_session']);
  });

  it('M7: không có cờ phiên thì không gọi refresh; request auth/* luôn kèm cookie', async () => {
    setSessionHint(false);
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async () => unauthorized());
    await expect(request('questions')).rejects.toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockImplementationOnce(async () => ok({ user, tokens: { accessToken: 'a' } }));
    await login({ email: 'a@example.com', password: 'x' });
    const [, init] = fetchMock.mock.calls[1];
    expect(init?.credentials).toBe('include');
    expect((init?.headers as Headers).get('X-Refresh-Transport')).toBe('cookie');
  });

  it('M7: xoá refresh token kiểu cũ còn sót trong sessionStorage', () => {
    window.sessionStorage.setItem('ME_ai_refresh_token', 'legacy-token');
    setSessionHint(true);
    expect(window.sessionStorage.getItem('ME_ai_refresh_token')).toBeNull();
  });

  it('maps canonical server field errors without exposing the submitted value', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      success: false,
      message: 'Dữ liệu không hợp lệ',
      code: 'VALIDATION_ERROR',
      errors: [{ field: 'email', message: 'Email không đúng định dạng' }],
    }), { status: 400 }));

    await expect(login({ email: 'invalid', password: 'password' })).rejects.toMatchObject({
      message: 'Dữ liệu không hợp lệ',
      code: 'VALIDATION_ERROR',
      fieldErrors: { email: 'Email không đúng định dạng' },
      status: 400,
    });
  });

  it('F-13: message lỗi dịch theo code và ngôn ngữ giao diện, giữ serverMessage gốc', async () => {
    const quotaError = () => new Response(JSON.stringify({
      success: false,
      message: 'Bạn đã dùng hết lượt tải JD/CV trong hôm nay. Vui lòng thử lại vào ngày mai.',
      code: 'INTAKE_QUOTA_EXCEEDED',
    }), { status: 429 });
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async () => quotaError()).mockImplementationOnce(async () => quotaError());

    useLanguageStore.getState().setLang('en');
    await expect(request('intake/jd')).rejects.toMatchObject({
      message: 'You have used all JD/CV uploads for today. Please try again tomorrow.',
      serverMessage: 'Bạn đã dùng hết lượt tải JD/CV trong hôm nay. Vui lòng thử lại vào ngày mai.',
      code: 'INTAKE_QUOTA_EXCEEDED',
    });

    useLanguageStore.getState().setLang('vi');
    await expect(request('intake/jd')).rejects.toMatchObject({
      message: 'Bạn đã dùng hết lượt tải JD/CV trong hôm nay. Vui lòng thử lại vào ngày mai.',
    });
  });

  it('authenticates streaming fetches with a header and never places the token in the URL', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 200 }));

    await authenticatedFetch('interviews/session-1/stream', {
      headers: { Accept: 'text/event-stream', 'Last-Event-ID': '7' },
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain('old');
    expect(String(url)).not.toContain('token=');
    expect((init?.headers as Headers).get('Authorization')).toBe('Bearer old');
    expect((init?.headers as Headers).get('Last-Event-ID')).toBe('7');
  });
});
