// Tác dụng: Retry gọi provider; không retry 429 do hết hạn mức ngày.
import { AppError } from '../../utils/AppError';

export const RETRY_LIMITS = Object.freeze({ attempts: 3, totalMs: 90000, attemptMs: 30000, baseMs: 250 });
interface RetryLimits { attempts: number; totalMs: number; attemptMs: number; baseMs: number; }
const unavailable = () => new AppError('AI provider unavailable', 503, 'AI_PROVIDER_UNAVAILABLE');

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
      console.error('Provider error attempt', attempt, error);
      const status = (error as {status?: number})?.status;
      const transient =
        timedOut || (status === 429 && !isDailyQuotaExhausted(error)) || [500, 502, 503, 504].includes(status ?? 0);
      if (!transient || attempt + 1 === limits.attempts) throw unavailable();
    } finally { if (timer) clearTimeout(timer); }
    const delay = limits.baseMs * 2 ** attempt * (0.5 + Math.random());
    if (Date.now() + delay >= deadline) throw unavailable();
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  throw unavailable();
}
