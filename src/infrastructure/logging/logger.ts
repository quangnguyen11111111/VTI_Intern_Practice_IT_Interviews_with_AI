// Tác dụng: Logger có cấu trúc (key sự kiện + metadata đã lọc), không in nội dung nhạy cảm.
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { redact } from '../../utils/redaction';

export const logContext = new AsyncLocalStorage<{ requestId?: string }>();
export const events = [
  'http.access', 'http.aborted', 'http.error.validation', 'http.error.authentication',
  'http.error.authorization', 'http.error.conflict', 'http.error.internal', 'http.error.request',
  'server.started', 'server.stopping', 'server.closed', 'server.startup_failed',
  'database.connected', 'database.connection_failed', 'scheduler.waiting', 'scheduler.started',
  'scheduler.stopped', 'scheduler.recurring_registered', 'job.queued', 'job.started', 'job.completed', 'job.failed', 'job.skipped',
  'ai.generating', 'ai.generated', 'ai.evaluating', 'ai.provider_failed', 'ai.prompt_debug',
  // Output AI bi tu choi (sai khuon / khong parse duoc): chi ma ly do + duong dan truong, xem services/ai/ai-output-log.ts.
  'ai.output_rejected',
  // F-20.4: output AI loi cu phap JSON nho da duoc sua tai cho (van qua zod) — chi ma + do dai.
  'ai.output_repaired',
  'interview.generating', 'interview.submitting', 'interview.saving',
  'interview.retry_generation', 'interview.retry_submission', 'audit.unavailable',
  'taxonomy.proposal.scan.empty', 'taxonomy.proposal.scan.completed',
  'intake.extraction_fallback',
  // TOKEN-1: moi lan boc tach JD/CV — loai, che do (AI/LEXICAL/CACHE), so token, thoi gian. Khong co chu CV/JD.
  'intake.extracted',
  // M3: xoa tai khoan / job retention — chi so dem, actorIdHash.
  'account.deleted', 'retention.dry_run', 'retention.failed',
  // M2: bo phien / job dong phien khong hoat dong — chi so dem.
  'interview.abandoned', 'interview.inactivity_sweep', 'interview.inactivity_sweep_failed',
  // P4-21: chuyen giong noi thanh chu — chi so do, khong bao gio co noi dung loi noi.
  'stt.transcribed', 'stt.suspect_output', 'stt.failed',
  // CALL-1 C3: nguoi phong van ao — chi so do + ma loi, khong ghi van ban cau hoi hay SDP.
  'avatar.session_opened', 'avatar.session_closed', 'avatar.spoke', 'avatar.failed',
  // AVATAR-1: admin bat/tat may GPU — chi ma viec (START/STOP) + loai loi, khong ghi thong bao tho cua Google.
  'avatar.vm_job_finished', 'avatar.vm_failed',
  // PROBE-1: AI khong sinh duoc cau noi tiep (qua gio / loi dich vu / sai khuon) -> dung cau kho hoac cau mau.
  // Chi ma ly do + thoi gian cho + id phien, khong ghi cau hoi hay cau tra loi.
  'ai.probe_failed',
  // REDIRECT-1: AI kiem tra lac de loi / qua gio -> khong keo lai (luot di tiep). Chi ma ly do + thoi gian cho.
  'ai.redirect_check_failed',
  // FITJ-1: model boc tach CV/JD rieng bi tu choi han -> thu lai bang model chung. Chi loai tai lieu + ma ly do.
  'ai.extraction_model_fallback',
  // FITJ-3: nguoi phan tung yeu cau Fit: xong (so lan goi dat / so yeu cau co phan quyet) hoac lui ve cong thuc (ma ly do).
  'fit.judge_completed', 'fit.judge_failed',
  'ai.closing_reply_failed',
  // SCORE-1 (ADR 006): dem co lech giua diem AI va do phu y chinh luc cham xong. Chi so dem + id phien.
  'evaluation.score_check',
  // SCORE-1: dung lai ket qua cham trong bo dem (khong goi AI). Chi id phien.
  'evaluation.cache_hit',
  'evaluation.learning_path_failed',
] as const;
export type LogEvent = typeof events[number];
type Level = 'debug' | 'info' | 'warn' | 'error';
export interface LogFields {
  requestId?: string;
  route?: string;
  method?: string;
  status?: number;
  durationMs?: number;
  actorIdHash?: string;
  resourceType?: 'user' | 'role' | 'level' | 'technology' | 'interview';
  resourceId?: string;
  jobName?: string;
  attempt?: number;
  promptLength?: number;
  promptHash?: string;
  interval?: string;
  scanned?: number;
  created?: number;
  updated?: number;
  skippedKnown?: number;
  deleted?: number;
  expired?: number;
  contentEligible?: number;
  recordEligible?: number;
  reasonCode?: string;
  schemaPath?: string;
  // P4-21 (STT)
  provider?: string;
  promptVersion?: string;
  audioBytes?: number;
  audioMs?: number;
  textLength?: number;
  textHash?: string;
  totalTokens?: number;
  // TOKEN-1 (boc tach JD/CV)
  promptTokens?: number;
  candidatesTokens?: number;
  extractionKind?: 'CV' | 'JD' | 'FIT_JUDGE';
  // FITJ-3: so lan goi nguoi phan / so lan dat / so yeu cau co phan quyet.
  runs?: number;
  validRuns?: number;
  judgedCount?: number;
  extractionMode?: 'AI' | 'LEXICAL' | 'CACHE';
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const hashActorId = (id: string): string | undefined =>
  /^[0-9a-f]{24}$/i.test(id) ? createHash('sha256').update(id).digest('hex') : undefined;

export function createLogger(sink: (line: string) => void = line => { process.stdout.write(line); }) {
  function write(level: Level, event: LogEvent, fields: LogFields = {}) {
    // Only fixed event codes and typed scalar fields reach JSON.stringify; arbitrary objects never do.
    if (!events.includes(event)) return;
    const safe: Record<string, unknown> = { timestamp: new Date().toISOString(), level, event };
    const descriptors = Object.getOwnPropertyDescriptors(fields);
    const scalar = (key: string): unknown => descriptors[key]?.value;
    const requestId = logContext.getStore()?.requestId ?? scalar('requestId');
    if (typeof requestId === 'string' && uuid.test(requestId)) safe.requestId = requestId;
    for (const key of ['status', 'durationMs', 'attempt', 'promptLength', 'scanned', 'created', 'updated', 'skippedKnown', 'audioBytes', 'audioMs', 'textLength', 'totalTokens', 'promptTokens', 'candidatesTokens', 'deleted', 'contentEligible', 'recordEligible', 'expired', 'runs', 'validRuns', 'judgedCount']) {
      const value = scalar(key);
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) safe[key] = value;
    }
    const patterns: Record<string, RegExp> = {
      route: /^(?:unmatched|\/(?:[a-zA-Z:][a-zA-Z0-9:_-]*\/?)*|\/)$/,
      method: /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/,
      actorIdHash: /^[a-f0-9]{64}$/,
      resourceId: /^[a-f0-9]{24}$/i,
      resourceType: /^(user|role|level|technology|interview)$/,
      jobName: /^(GENERATE_QUESTIONS|EVALUATE_ANSWERS|TAXONOMY_PROPOSAL_SCAN)$/,
      interval: /^[0-9]+ (second|seconds|minute|minutes|hour|hours|day|days)$/,
      promptHash: /^[a-f0-9]{64}$/,
      reasonCode: /^[A-Z][A-Z0-9_]{0,59}$/,
      schemaPath: /^[a-zA-Z0-9_.]{1,120}$/,
      provider: /^(gemini|whisper|mock|disabled|livetalking|google-cloud-tts)$/,
      promptVersion: /^[A-Z0-9]{1,12}-v[0-9]{1,4}$/,
      textHash: /^[a-f0-9]{16,64}$/,
      extractionKind: /^(CV|JD|FIT_JUDGE)$/,
      extractionMode: /^(AI|LEXICAL|CACHE)$/,
    };
    for (const [key, pattern] of Object.entries(patterns)) {
      const value = scalar(key);
      if (typeof value === 'string' && value.length <= 160 && pattern.test(value)) {
        // IDs/hashes have already been constrained and may contain long numeric runs.
        safe[key] = ['actorIdHash', 'resourceId', 'promptHash', 'textHash'].includes(key) ? value : redact(value);
      }
    }
    sink(JSON.stringify(safe) + '\n');
  }
  return {
    // Dev-only by convention: callers must check AppEnv.NODE_ENV themselves
    // (see GeminiAiProvider) so this module stays out of the raw environment
    // object — only src/config/env.ts may read it directly (see
    // tests/security/runtime-env-boundary.unit.test.ts).
    debug: (event: LogEvent, fields?: LogFields) => write('debug', event, fields),
    info: (event: LogEvent, fields?: LogFields) => write('info', event, fields),
    warn: (event: LogEvent, fields?: LogFields) => write('warn', event, fields),
    error: (event: LogEvent, fields?: LogFields) => write('error', event, fields),
  };
}
export type Logger = ReturnType<typeof createLogger>;
export const logger = createLogger();
