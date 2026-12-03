// Tác dụng: Retry gọi provider; không retry 429 do hết hạn mức ngày.
import { AppError } from '../../utils/AppError';
import { logger } from '../../infrastructure/logging/logger';

// T3 (03/12/2026): attemptMs 30s -> 60s, totalMs 90s -> 150s. Model co "suy nghi" (gemini-3.6-flash + thinkingBudget)
// cham mot buoi mat ~25-35s khi binh thuong, nen 30s cat ngang ca khi Gemini chi hoi cham (do thuc te: 8/9 lan thu
// PROVIDER_TIMEOUT). totalMs = 2 lan thu day du + mot lan thu ngan. Worker phai giu khoa LAU HON totalMs
// (InterviewOperationProcessor: leaseMs mac dinh = totalMs + 30s), neu khong worker khac lay lai va goi AI lan nua.
export const RETRY_LIMITS = Object.freeze({ attempts: 3, totalMs: 150000, attemptMs: 60000, baseMs: 250 });
interface RetryLimits { attempts: number; totalMs: number; attemptMs: number; baseMs: number; }
// Ba ma loi, cung mot message chung (khong lo chi tiet). classifyProviderError dua vao MA de quyet dinh thu lai:
//   AI_PROVIDER_UNAVAILABLE: tam thoi (timeout, 429 theo phut, 5xx) da het luot thu o day -> worker thu lai sau.
//   AI_PROVIDER_REJECTED:    loi vinh vien (400/401/403/404/422...) -> khong thu lai.
//   AI_QUOTA_EXHAUSTED:      het han muc NGAY -> khong thu lai (C3, 25/11/2026: truoc day ca 3 deu la UNAVAILABLE).
const unavailable = () => new AppError('AI provider unavailable', 503, 'AI_PROVIDER_UNAVAILABLE');
const rejected = () => new AppError('AI provider unavailable', 502, 'AI_PROVIDER_REJECTED');
const quotaExhausted = () => new AppError('AI provider unavailable', 429, 'AI_QUOTA_EXHAUSTED');

// 429 do het han muc NGAY (vd. Gemini free tier "requests per day") se khong phuc hoi trong vai giay,
// thu lai chi ton them request vo ich. 429 theo phut (RPM/TPM) van thu lai binh thuong.
// Gemini SDK: errorDetails[].violations[].quotaId vd "GenerateRequestsPerDayPerProjectPerModel-FreeTier".
export function isDailyQuotaExhausted(error: unknown): boolean {
  const candidate = error as { status?: unknown; message?: unknown; errorDetails?: unknown } | null;
  if (candidate?.status !== 429) return false;
  const details = Array.isArray(candidate.errorDetails) ? candidate.errorDetails : [];
  const quotaIds = details.flatMap((detail) => {
    const violations = (detail as { violations?: unknown })?.violations;
    return Array.isArray(violations) ? violations.map((v) => String((v as { quotaId?: unknown })?.quotaId ?? '')) : [];
  });
  if (quotaIds.some((id) => /perday/i.test(id))) return true;
  return /per[\s_-]?day/i.test(String(candidate.message ?? ''));
}
export async function providerRetry<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  limits: RetryLimits = RETRY_LIMITS
): Promise<T> {
  const deadline = Date.now() + limits.totalMs;
  for (let attempt = 0; attempt < limits.attempts; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw unavailable();
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;
    try {
      return await Promise.race([operation(controller.signal), new Promise<never>((_, reject) => {
        timer = setTimeout(() => { timedOut = true; controller.abort(); reject(unavailable()); }, Math.min(remaining, limits.attemptMs));
      })]);
    } catch (error) {
      const status = (error as {status?: number})?.status;
      // Khong in object loi: loi SDK/zod co the kem noi dung request/output. Chi ghi so lan thu + ma HTTP.
      logger.warn('ai.provider_failed', {
        attempt: attempt + 1,
        status: typeof status === 'number' ? status : undefined,
        reasonCode: timedOut ? 'PROVIDER_TIMEOUT' : typeof status === 'number' ? `PROVIDER_HTTP_${status}` : 'PROVIDER_ERROR',
      });
      const transient =
        timedOut || (status === 429 && !isDailyQuotaExhausted(error)) || [500, 502, 503, 504].includes(status ?? 0);
      if (!timedOut && status === 429 && isDailyQuotaExhausted(error)) throw quotaExhausted();
      if (!transient) throw rejected();
      if (attempt + 1 === limits.attempts) throw unavailable();
    } finally { if (timer) clearTimeout(timer); }
    const delay = limits.baseMs * 2 ** attempt * (0.5 + Math.random());
    if (Date.now() + delay >= deadline) throw unavailable();
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  throw unavailable();
}
