// Tác dụng: Kiểm thử nhánh output AI bị từ chối / gọi AI lỗi không in nội dung ra log (H4, 25/11/2026):
//   cài một chuỗi "canary" vào output AI giả, bắt mọi dòng log, khẳng định canary không xuất hiện.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validateEvaluationResult } from '../../src/services/ai/output-validation';
import { parseProviderJson, validateEvaluation, validateGeneration } from '../../src/services/ai/prompt-security';
import { validateQuestionDraft } from '../../src/services/ai/question-draft-prompt';
import { providerRetry } from '../../src/services/ai/provider-retry';

const CANARY = 'CANARY_H4_7f3a9c_noi_dung_khong_duoc_log';
const QID = 'a'.repeat(24);

let lines: string[] = [];

beforeEach(() => {
  lines = [];
  for (const stream of [process.stdout, process.stderr]) {
    vi.spyOn(stream, 'write').mockImplementation(((chunk: unknown) => {
      lines.push(String(chunk));
      return true;
    }) as typeof stream.write);
  }
  for (const method of ['log', 'info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      lines.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
    });
  }
});

afterEach(() => {
  vi.restoreAllMocks();
});

const allLogs = () => lines.join('\n');

function expectRejectedLog(reasonCode: string) {
  const entry = lines.map((l) => l.trim()).filter((l) => l.startsWith('{')).map((l) => JSON.parse(l))
    .find((e) => e.event === 'ai.output_rejected' && e.reasonCode === reasonCode);
  expect(entry, `thiếu dòng log ai.output_rejected/${reasonCode}`).toBeDefined();
  return entry;
}

describe('H4: output AI bị từ chối không lọt nội dung vào log', () => {
  it('validateEvaluationResult (luồng Outbox) sai khuôn: chỉ log mã lý do + đường dẫn trường', () => {
    const bad = { evaluations: [{ questionId: QID, feedback: { en: CANARY, vi: CANARY }, score: 99 }] };
    expect(() => validateEvaluationResult(bad, [{ id: QID }])).toThrow();
    expect(allLogs()).not.toContain(CANARY);
    const entry = expectRejectedLog('OUTPUT_SCHEMA_INVALID');
    expect(entry.schemaPath).toMatch(/^[a-zA-Z0-9_.]+$/);
  });

  it('validateEvaluation (provider) sai khuôn', () => {
    const bad = { evaluations: [{ questionId: QID, feedback: { en: CANARY, vi: CANARY }, score: 'x' }] };
    expect(() => validateEvaluation(bad, [{ id: QID } as any], [])).toThrow();
    expect(allLogs()).not.toContain(CANARY);
    expectRejectedLog('EVALUATION_SCHEMA_INVALID');
  });

  it('validateGeneration sai khuôn', () => {
    expect(() => validateGeneration([{ order: 1, content: { en: CANARY } }])).toThrow();
    expect(allLogs()).not.toContain(CANARY);
    expectRejectedLog('GENERATION_SCHEMA_INVALID');
  });

  it('parseProviderJson không parse được: chỉ log độ dài', () => {
    const raw = `{"feedback": "${CANARY}" -- json hỏng`;
    expect(() => parseProviderJson(raw)).toThrow();
    expect(allLogs()).not.toContain(CANARY);
    expect(expectRejectedLog('OUTPUT_JSON_PARSE_FAILED').textLength).toBe(raw.length);
  });

  it('validateQuestionDraft sai khuôn', () => {
    expect(() => validateQuestionDraft([{ content: CANARY }], 1, ['REACT'])).toThrow();
    expect(allLogs()).not.toContain(CANARY);
    expectRejectedLog('QUESTION_DRAFT_SCHEMA_INVALID');
  });

  it('providerRetry: lỗi provider có nội dung trong message không bị in ra', async () => {
    const error = Object.assign(new Error(`request body chứa ${CANARY}`), { status: 400 });
    await expect(providerRetry(async () => { throw error; })).rejects.toThrow();
    expect(allLogs()).not.toContain(CANARY);
    expect(allLogs()).toContain('PROVIDER_HTTP_400');
  });
});
