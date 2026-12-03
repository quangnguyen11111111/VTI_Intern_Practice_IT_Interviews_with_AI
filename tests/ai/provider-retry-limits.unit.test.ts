// Tác dụng: Kiểm thử giới hạn thời gian gọi AI (T3, 03/12/2026): mỗi lần thử 60 giây, tổng 150 giây; lần gọi trả lời
//   sau 45 giây vẫn thành công; khoá thao tác của worker luôn dài hơn tổng thời gian gọi AI.
import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { providerRetry, RETRY_LIMITS } from '../../src/services/ai/provider-retry';
import { DEFAULT_OPERATION_LEASE_MS } from '../../src/services/interview/InterviewOperationProcessor';

afterEach(() => vi.useRealTimers());

describe('Giới hạn thời gian gọi AI (T3)', () => {
  it('mỗi lần thử 60 giây, tổng 150 giây, tối đa 3 lần', () => {
    expect(RETRY_LIMITS).toMatchObject({ attempts: 3, attemptMs: 60_000, totalMs: 150_000 });
  });

  it('khoá thao tác của worker dài hơn tổng thời gian một lần gọi AI (không bị worker khác lấy lại giữa chừng)', () => {
    expect(DEFAULT_OPERATION_LEASE_MS).toBeGreaterThan(RETRY_LIMITS.totalMs);
  });

  it('Gemini trả lời sau 45 giây: thành công ngay lần thử đầu (trước đây bị cắt ở 30 giây)', async () => {
    vi.useFakeTimers();
    const call = vi.fn(() => new Promise<string>((resolve) => setTimeout(() => resolve('ok'), 45_000)));
    const result = providerRetry(call);
    await vi.advanceTimersByTimeAsync(45_000);
    await expect(result).resolves.toBe('ok');
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('không trả lời: dừng sau đúng 3 lần thử và không quá 150 giây', async () => {
    vi.useFakeTimers();
    const start = Date.now();
    const call = vi.fn(() => new Promise<string>(() => {}));
    const result = expect(providerRetry(call)).rejects.toMatchObject({ code: 'AI_PROVIDER_UNAVAILABLE' });
    await vi.runAllTimersAsync();
    await result;
    expect(call).toHaveBeenCalledTimes(3);
    expect(Date.now() - start).toBeLessThanOrEqual(RETRY_LIMITS.totalMs);
  });
});
