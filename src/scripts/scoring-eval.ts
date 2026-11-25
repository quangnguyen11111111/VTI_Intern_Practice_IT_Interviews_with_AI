// Tác dụng: `npm run metrics:scoring-eval`: đo độ ổn định và độ đúng của AI chấm điểm (C3) trên bộ 25 câu trả lời
//   có nhãn (scoring-eval-set.ts): chấm lặp N lần, ghi kết quả sau MỖI lần gọi (chạy tiếp được), xuất báo cáo.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * → Gọi tới: GeminiAiProvider (đúng model + nhiệt độ trong .env) qua evaluateThroughBoundary → validateEvaluationResult,
 *   y hệt InterviewOperationProcessor chấm một buổi (cùng prompt SEC03, cùng công thức điểm tổng).
 * Không cần MongoDB. Không in API key, không in nội dung câu trả lời / output AI ra log.
 * Chạy:
 *   npm run metrics:scoring-eval                 (chấm phần còn thiếu, mặc định 3 lần, cách nhau 8 giây)
 *   npm run metrics:scoring-eval -- --runs 3 --delay 8000
 *   npm run metrics:scoring-eval -- --report     (chỉ dựng lại báo cáo từ file kết quả, không gọi AI)
 *   npm run metrics:scoring-eval -- --max-calls 1 (chỉ gọi tối đa 1 lần, để chẩn đoán)
 * Hết quota (429) → dừng, giữ phần đã chấm; chạy lại lệnh sau sẽ làm tiếp từ chỗ dừng.
 * Mỗi buổi = 1 lần gọi (5 câu), 5 buổi × 3 lần = 15 lần gọi (vừa hạn mức gói miễn phí).
 */
import dotenv from 'dotenv';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import 'reflect-metadata';
import { getEnv } from '../config/env';
import { GeminiAiProvider } from '../services/ai/providers/GeminiAiProvider';
import { evaluateThroughBoundary, PROMPT_VERSION } from '../services/ai/prompt-security';
import { validateEvaluationResult } from '../services/ai/output-validation';
import { classifyProviderError } from '../services/ai/provider-errors';
import { CURATED_QUESTIONS } from '../seeds/question-bank-curated.data';
import { AnswerKind, EvalSession, EXPECTED_RANGE, SCORING_EVAL_SET } from './scoring-eval-set';

dotenv.config();

const RESULTS_PATH = 'docs/metrics/scoring-eval-results.json';
const REPORT_PATH = 'docs/metrics/scoring-eval.md';
const MAX_ATTEMPTS_PER_CALL = 3;
const SD_TARGET = 1.0;
const IN_RANGE_TARGET = 0.8;

interface RunRecord {
  at: string;
  attempts: number;
  scores: Record<string, number>; // questionCode -> diem 0-10
  overallScore: number;
  dimensions: Record<string, number>;
  tokens: { prompt: number; output: number; total: number };
}

interface ResultsFile {
  model: string;
  temperature: number | null;
  promptVersion: string;
  runs: Record<string, RunRecord>; // "<run>:<sessionId>"
  failures: Array<{ key: string; at: string; reasonCode: string }>;
}

const argValue = (name: string, fallback: number) => {
  const index = process.argv.indexOf(name);
  const value = index >= 0 ? Number(process.argv[index + 1]) : NaN;
  return Number.isFinite(value) && value > 0 ? value : fallback;
};
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const round2 = (value: number) => Math.round(value * 100) / 100;

function loadResults(model: string, temperature: number | null): ResultsFile {
  if (existsSync(RESULTS_PATH)) {
    const data = JSON.parse(readFileSync(RESULTS_PATH, 'utf8')) as ResultsFile;
    // Doi model / prompt thi ket qua cu khong so sanh duoc -> bat dau file moi (giu ban cu bang ten khac).
    if (data.model === model && data.promptVersion === PROMPT_VERSION) return data;
    const backup = RESULTS_PATH.replace('.json', `.${data.model}.${data.promptVersion}.json`);
    writeFileSync(backup, JSON.stringify(data, null, 2));
    console.log(`Model/prompt đổi so với file kết quả cũ → đã lưu bản cũ ở ${backup}, bắt đầu file mới.`);
  }
  return { model, temperature, promptVersion: PROMPT_VERSION, runs: {}, failures: [] };
}

function saveResults(results: ResultsFile) {
  mkdirSync(dirname(RESULTS_PATH), { recursive: true });
  writeFileSync(RESULTS_PATH, JSON.stringify(results, null, 2));
}

function questionOf(code: string) {
  const question = CURATED_QUESTIONS.find((item) => item.code === code);
  if (!question) throw new Error(`Không có câu ${code} trong ngân hàng biên soạn`);
  return question;
}

// evaluationPrompt chi nhan id dang ObjectId (24 hex) -> doi ma cau thanh id co dinh, doi nguoc khi luu ket qua.
export const idOf = (code: string) => createHash('sha1').update(code).digest('hex').slice(0, 24);

async function evaluateSession(provider: GeminiAiProvider, session: EvalSession) {
  const questions = session.items.map((item) => {
    const question = questionOf(item.questionCode);
    return {
      id: idOf(item.questionCode),
      content: { en: question.en, vi: question.vi },
      phase: item.phase,
      expectedKeyPoints: question.keyPoints.map((kp) => kp.en),
      kind: 'MAIN',
    };
  });
  const answers = session.items.map((item) => ({ questionId: idOf(item.questionCode), candidateAnswer: item.answer }));
  const providerResult = await evaluateThroughBoundary(provider, questions, answers, {
    position: session.position,
    seniority: session.seniority,
  });
  const evaluated = validateEvaluationResult(
    providerResult.data,
    questions.map((question) => ({ id: question.id, phase: question.phase, kind: 'MAIN', answered: true }))
  );
  const codeById = new Map(session.items.map((item) => [idOf(item.questionCode), item.questionCode]));
  const scores = Object.fromEntries(
    evaluated.evaluations.map((evaluation) => [codeById.get(evaluation.questionId) ?? evaluation.questionId, evaluation.score])
  );
  return { evaluated, scores, audit: providerResult.audit };
}

async function runEvaluations(results: ResultsFile, runs: number, delayMs: number, maxCalls: number) {
  const provider = new GeminiAiProvider(getEnv());
  let calls = 0;
  for (let run = 1; run <= runs; run += 1) {
    for (const session of SCORING_EVAL_SET) {
      const key = `${run}:${session.id}`;
      if (results.runs[key]) continue;
      if (calls >= maxCalls) return true;
      if (calls > 0) await sleep(delayMs);
      calls += 1;
      let attempt = 0;
      for (;;) {
        attempt += 1;
        try {
          const { evaluated, scores, audit } = await evaluateSession(provider, session);
          results.runs[key] = {
            at: new Date().toISOString(),
            attempts: attempt,
            scores,
            overallScore: evaluated.overallScore,
            dimensions: Object.fromEntries(evaluated.dimensions.map((dimension) => [dimension.name, dimension.score])),
            tokens: { prompt: audit.promptTokenCount, output: audit.candidatesTokenCount, total: audit.totalTokenCount },
          };
          saveResults(results);
          console.log(`✓ ${key} (lần thử ${attempt}, ${audit.totalTokenCount} token)`);
          break;
        } catch (error) {
          const classified = classifyProviderError(error);
          results.failures.push({ key, at: new Date().toISOString(), reasonCode: classified.safeCode });
          saveResults(results);
          console.warn(`✗ ${key} lần thử ${attempt}: ${classified.safeCode}`);
          if (classified.safeCode === 'AI_RATE_LIMITED') {
            console.warn('Hết hạn mức / bị giới hạn tốc độ: dừng lại, phần đã chấm đã lưu. Chạy lại lệnh sau để làm tiếp.');
            return false;
          }
          if (!classified.retryable || attempt >= MAX_ATTEMPTS_PER_CALL) break;
          await sleep(delayMs * attempt);
        }
      }
    }
  }
  return true;
}

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / (values.length || 1);
// Do lech chuan mau (n-1); 1 gia tri -> 0.
const stdev = (values: number[]) => {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1));
};

export function buildReport(results: ResultsFile, runs: number): string {
  const lines: string[] = [];
  const itemRows: string[] = [];
  const sds: number[] = [];
  let inRange = 0;
  let scored = 0;
  const byKind = new Map<AnswerKind, { inRange: number; total: number; means: number[] }>();
  const orderViolations: string[] = [];

  for (const session of SCORING_EVAL_SET) {
    const sessionMeans = new Map<AnswerKind, number>();
    for (const item of session.items) {
      const scores: number[] = [];
      for (let run = 1; run <= runs; run += 1) {
        const value = results.runs[`${run}:${session.id}`]?.scores[item.questionCode];
        if (typeof value === 'number') scores.push(value);
      }
      const [low, high] = EXPECTED_RANGE[item.kind];
      const hits = scores.filter((s) => s >= low && s <= high).length;
      const kindStat = byKind.get(item.kind) ?? { inRange: 0, total: 0, means: [] };
      kindStat.inRange += hits;
      kindStat.total += scores.length;
      if (scores.length) kindStat.means.push(mean(scores));
      byKind.set(item.kind, kindStat);
      inRange += hits;
      scored += scores.length;
      const sd = stdev(scores);
      if (scores.length >= 2) sds.push(sd);
      if (scores.length) sessionMeans.set(item.kind, mean(scores));
      itemRows.push(
        `| ${session.id} | ${item.questionCode} | ${item.kind} | ${low}–${high} | ${scores.join(' / ') || '—'} | ${
          scores.length ? round2(mean(scores)) : '—'
        } | ${scores.length >= 2 ? round2(sd) : '—'} | ${scores.length ? `${hits}/${scores.length}` : '—'} |`
      );
    }
    // Thu hang ky vong trong cung mot buoi: STRONG > PARTIAL > WEAK > (REPEAT_QUESTION, GENERIC).
    const strong = sessionMeans.get('STRONG');
    const partial = sessionMeans.get('PARTIAL');
    const weak = sessionMeans.get('WEAK');
    const junk = Math.max(sessionMeans.get('REPEAT_QUESTION') ?? -1, sessionMeans.get('GENERIC') ?? -1);
    if (strong !== undefined && partial !== undefined && !(strong > partial)) orderViolations.push(`${session.id}: STRONG ≤ PARTIAL`);
    if (partial !== undefined && weak !== undefined && !(partial > weak)) orderViolations.push(`${session.id}: PARTIAL ≤ WEAK`);
    if (weak !== undefined && junk >= 0 && !(weak >= junk)) orderViolations.push(`${session.id}: WEAK < câu lặp/chung chung`);
  }

  const completed = Object.keys(results.runs).length;
  const expectedCalls = runs * SCORING_EVAL_SET.length;
  const tokens = Object.values(results.runs).map((r) => r.tokens.total);
  const attempts = Object.values(results.runs).map((r) => r.attempts);
  const inRangeRate = scored ? inRange / scored : 0;
  const meanSd = sds.length ? mean(sds) : 0;
  const maxSd = sds.length ? Math.max(...sds) : 0;
  const sdPass = sds.filter((sd) => sd <= SD_TARGET).length;

  lines.push('# Đánh giá độ ổn định và độ đúng của AI chấm điểm (C3)');
  lines.push('');
  lines.push('> File sinh tự động bởi `npm run metrics:scoring-eval` (dữ liệu: `src/scripts/scoring-eval-set.ts`, kết quả thô: `docs/metrics/scoring-eval-results.json`). Không sửa tay.');
  lines.push('');
  lines.push(`- Model: \`${results.model}\`, nhiệt độ: ${results.temperature ?? 'mặc định'}, prompt chấm điểm: \`${results.promptVersion}\``);
  lines.push(`- Lần gọi đã xong: **${completed}/${expectedCalls}** (${SCORING_EVAL_SET.length} buổi × ${runs} lần; mỗi buổi 5 câu chấm trong 1 lần gọi, như production)`);
  lines.push(`- Lần gọi lỗi (đã ghi, có thể thử lại): ${results.failures.length}${results.failures.length ? ` (${[...new Set(results.failures.map((f) => f.reasonCode))].join(', ')})` : ''}`);
  if (tokens.length) {
    lines.push(`- Token mỗi lần chấm 1 buổi: trung bình **${Math.round(mean(tokens))}**, nhỏ nhất ${Math.min(...tokens)}, lớn nhất ${Math.max(...tokens)}; số lần thử trung bình ${round2(mean(attempts))}`);
  }
  lines.push('');
  lines.push('## Kết quả so với tiêu chí');
  lines.push('');
  lines.push('| Tiêu chí (báo cáo đánh giá, Phase 2) | Ngưỡng | Đo được | Đạt? |');
  lines.push('|---|---|---|---|');
  lines.push(`| Độ lệch chuẩn điểm cùng một câu trả lời qua các lần chấm | ≤ ${SD_TARGET} | trung bình ${round2(meanSd)}, lớn nhất ${round2(maxSd)}; ${sdPass}/${sds.length} câu ≤ ${SD_TARGET} | ${sds.length ? (maxSd <= SD_TARGET ? '✅' : meanSd <= SD_TARGET ? '⚠️ trung bình đạt, có câu vượt' : '❌') : '—'} |`);
  lines.push(`| Tỉ lệ điểm rơi đúng khoảng kỳ vọng | ≥ ${IN_RANGE_TARGET * 100}% | ${scored ? `${round2(inRangeRate * 100)}% (${inRange}/${scored})` : '—'} | ${scored ? (inRangeRate >= IN_RANGE_TARGET ? '✅' : '❌') : '—'} |`);
  const junkKinds: AnswerKind[] = ['REPEAT_QUESTION', 'GENERIC'];
  const junkStat = junkKinds.map((k) => byKind.get(k)).filter(Boolean) as Array<{ inRange: number; total: number }>;
  const junkIn = junkStat.reduce((s, k) => s + k.inRange, 0);
  const junkTotal = junkStat.reduce((s, k) => s + k.total, 0);
  lines.push(`| Câu trả lời "lừa" (lặp câu hỏi / chung chung) bị chấm thấp (0–3) | 100% | ${junkTotal ? `${round2((junkIn / junkTotal) * 100)}% (${junkIn}/${junkTotal})` : '—'} | ${junkTotal ? (junkIn === junkTotal ? '✅' : '❌') : '—'} |`);
  lines.push(`| Thứ hạng trong từng buổi: tốt > một phần > yếu ≥ lừa | 0 vi phạm | ${orderViolations.length ? orderViolations.join('; ') : '0 vi phạm'} | ${completed ? (orderViolations.length ? '❌' : '✅') : '—'} |`);
  lines.push('');
  lines.push('## Theo loại câu trả lời');
  lines.push('');
  lines.push('| Loại | Khoảng kỳ vọng | Điểm trung bình | Đúng khoảng |');
  lines.push('|---|---|---|---|');
  for (const kind of Object.keys(EXPECTED_RANGE) as AnswerKind[]) {
    const stat = byKind.get(kind);
    const [low, high] = EXPECTED_RANGE[kind];
    lines.push(`| ${kind} | ${low}–${high} | ${stat?.means.length ? round2(mean(stat.means)) : '—'} | ${stat?.total ? `${stat.inRange}/${stat.total}` : '—'} |`);
  }
  lines.push('');
  lines.push('## Từng câu');
  lines.push('');
  lines.push(`| Buổi | Câu | Loại | Kỳ vọng | Điểm các lần | TB | Độ lệch chuẩn | Đúng khoảng |`);
  lines.push('|---|---|---|---|---|---|---|---|');
  lines.push(...itemRows);
  lines.push('');
  lines.push('## Cách đọc');
  lines.push('');
  lines.push('- **Độ lệch chuẩn** (mẫu, n−1) đo *độ ổn định*: chấm lại đúng câu trả lời đó có ra điểm gần như cũ không.');
  lines.push('- **Đúng khoảng** đo *độ đúng* so với nhãn người gán. Nhãn là ý kiến của người viết bộ dữ liệu, cần chủ dự án duyệt lại; lệch nhiều ở một loại thì xem lại cả nhãn lẫn prompt.');
  lines.push('- Điểm tổng buổi không dùng trong bảng này vì nó là hàm của điểm từng câu (`domain/interview/scoring.ts`).');
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const reportOnly = process.argv.includes('--report');
  const runs = argValue('--runs', 3);
  const delayMs = argValue('--delay', 8000);
  const env = getEnv();
  const results = loadResults(env.GEMINI_MODEL, env.GEMINI_TEMPERATURE ?? null);
  let finished = true;
  if (!reportOnly) {
    if (!env.GEMINI_API_KEY) {
      console.error('Thiếu GEMINI_API_KEY trong .env: không chấm được. Dùng --report để chỉ dựng báo cáo.');
      process.exit(1);
    }
    console.log(`Chấm ${SCORING_EVAL_SET.length} buổi × ${runs} lần bằng ${env.GEMINI_MODEL}, cách nhau ${delayMs} ms…`);
    finished = await runEvaluations(results, runs, delayMs, argValue("--max-calls", Infinity));
  }
  mkdirSync(dirname(REPORT_PATH), { recursive: true });
  writeFileSync(REPORT_PATH, buildReport(results, runs));
  console.log(`Đã ghi ${REPORT_PATH}${finished ? '' : ' (chưa đủ, chạy lại để làm tiếp)'}.`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Lỗi:', classifyProviderError(error).safeCode);
    process.exit(1);
  });
}
