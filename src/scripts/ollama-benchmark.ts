// Tác dụng: Benchmark Ollama cho 4 luồng AI.
/**
 * Benchmark thời gian xử lý AI khi dùng Ollama cho 4 luồng chính:
 *   1. Trích xuất CV   (extractCvSafely)
 *   2. Trích xuất JD   (extractJdSafely)
 *   3. Sinh câu hỏi    (generateSafely)
 *   4. Đánh giá        (evaluateSafely)
 *
 * Chạy: npx tsx src/scripts/ollama-benchmark.ts [--runs=N] [--no-warmup]
 *
 * Dùng đúng OllamaAiProvider + prompt + validation như production, nên thời gian đo được
 * bao gồm cả retry (nếu model trả JSON lỗi) giống hệt khi người dùng thao tác thật.
 */
import 'reflect-metadata';
import mongoose from 'mongoose';
import { getEnv } from '../config/env';
import { OllamaAiProvider } from '../services/ai/providers/OllamaAiProvider';
import { extractCvSafely, extractJdSafely } from '../services/ai/extraction-prompt';
import { generateSafely, evaluateSafely, EvaluationQuestion } from '../services/ai/prompt-security';
import SkillNode from '../models/skill-node.model';
import { SAMPLE_CV, SAMPLE_JD, SAMPLE_ANSWERS, FALLBACK_SKILL_CODES } from './ollama-benchmark-fixtures';

interface OllamaMetrics {
  totalMs: number;
  loadMs: number;
  promptEvalMs: number;
  evalMs: number;
  promptTokens: number;
  outputTokens: number;
}

// Bắt metrics nội bộ của Ollama (load/prompt eval/generation) bằng cách bọc fetch toàn cục,
// không cần sửa provider. Mỗi bước có thể gồm nhiều lần gọi nếu provider retry.
const captured: OllamaMetrics[] = [];
const ns = (v: unknown) => (typeof v === 'number' ? v / 1e6 : 0);
const originalFetch = globalThis.fetch;
globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
  const res = await originalFetch(input, init);
  if (String(input).endsWith('/api/chat') && res.ok) {
    try {
      const body = (await res.clone().json()) as Record<string, unknown>;
      captured.push({
        totalMs: ns(body.total_duration),
        loadMs: ns(body.load_duration),
        promptEvalMs: ns(body.prompt_eval_duration),
        evalMs: ns(body.eval_duration),
        promptTokens: Number(body.prompt_eval_count ?? 0),
        outputTokens: Number(body.eval_count ?? 0),
      });
    } catch {
      /* ignore */
    }
  }
  return res;
}) as typeof fetch;

interface StepResult {
  step: string;
  run: number;
  ok: boolean;
  wallMs: number;
  calls: number;
  loadMs: number;
  promptEvalMs: number;
  evalMs: number;
  promptTokens: number;
  outputTokens: number;
  error?: string;
}

async function timeStep(step: string, run: number, fn: () => Promise<unknown>): Promise<StepResult> {
  const before = captured.length;
  const start = performance.now();
  let ok = true;
  let error: string | undefined;
  try {
    await fn();
  } catch (e) {
    ok = false;
    error = (e as Error)?.message ?? String(e);
  }
  const wallMs = performance.now() - start;
  const calls = captured.slice(before);
  const sum = (k: keyof OllamaMetrics) => calls.reduce((s, c) => s + c[k], 0);
  const r: StepResult = {
    step, run, ok, wallMs, calls: calls.length,
    loadMs: sum('loadMs'), promptEvalMs: sum('promptEvalMs'), evalMs: sum('evalMs'),
    promptTokens: sum('promptTokens'), outputTokens: sum('outputTokens'), error,
  };
  const tps = r.evalMs > 0 ? (r.outputTokens / (r.evalMs / 1000)).toFixed(1) : '-';
  console.log(
    `  [run ${run}] ${step.padEnd(18)} ${ok ? 'OK  ' : 'FAIL'} ${(wallMs / 1000).toFixed(1).padStart(6)}s ` +
      `| calls=${r.calls} in=${r.promptTokens} out=${r.outputTokens} ${tps} tok/s` +
      (error ? ` | ${error}` : '')
  );
  return r;
}

async function loadSkillCodes(uri: string): Promise<{ codes: string[]; source: string }> {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
    const nodes = await SkillNode.find({ status: 'ACTIVE' }).select('code').lean();
    const codes = nodes.map((n: any) => n.code).filter(Boolean);
    if (codes.length > 0) return { codes, source: `MongoDB (${codes.length} codes)` };
  } catch {
    /* fall through */
  }
  return { codes: FALLBACK_SKILL_CODES, source: `fallback (${FALLBACK_SKILL_CODES.length} codes)` };
}

async function main() {
  const runsArg = process.argv.find((a) => a.startsWith('--runs='));
  const runs = runsArg ? Math.max(1, parseInt(runsArg.split('=')[1], 10) || 1) : 1;
  const warmup = !process.argv.includes('--no-warmup');

  const env = getEnv();
  const provider = new OllamaAiProvider(env);
  const { codes, source } = await loadSkillCodes(env.MONGODB_URI);

  console.log('=== Ollama benchmark ===');
  console.log(`Model: ${env.OLLAMA_MODEL} | num_ctx=${env.OLLAMA_NUM_CTX} | num_predict=${env.OLLAMA_MAX_OUTPUT_TOKENS} | temp=${env.OLLAMA_TEMPERATURE}`);
  console.log(`Skill codes: ${source} | runs=${runs}`);

  if (warmup) {
    const t = performance.now();
    await originalFetch(`${env.OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: env.OLLAMA_MODEL, prompt: 'hi', stream: false, options: { num_ctx: env.OLLAMA_NUM_CTX, num_predict: 1 } }),
    }).then((r) => r.json());
    console.log(`Warm-up (load model vào RAM/VRAM): ${((performance.now() - t) / 1000).toFixed(1)}s\n`);
  }

  const results: StepResult[] = [];
  for (let run = 1; run <= runs; run++) {
    results.push(await timeStep('CV extraction', run, () => extractCvSafely(provider, SAMPLE_CV, codes)));
    results.push(await timeStep('JD extraction', run, () => extractJdSafely(provider, SAMPLE_JD, codes)));

    let questions: EvaluationQuestion[] = [];
    results.push(
      await timeStep('Question gen', run, async () => {
        const { data } = await generateSafely(provider, {
          jobPosition: 'Backend Developer',
          level: 'Middle',
          techStacks: ['Node.js', 'TypeScript', 'MongoDB', 'Redis', 'Docker'],
          jdText: SAMPLE_JD,
        });
        questions = data.map((q) => ({
          id: new mongoose.Types.ObjectId().toHexString(),
          content: q.content,
        }));
      })
    );

    if (questions.length === 0) {
      // Generation lỗi -> dùng bộ câu hỏi mẫu để vẫn đo được bước đánh giá.
      questions = [
        'Explain the Node.js event loop.',
        'How would you optimise a slow MongoDB query?',
        'How do you use Redis for caching?',
        'What are the trade-offs of microservices?',
        'How do you set up CI/CD with Docker?',
      ].map((en) => ({ id: new mongoose.Types.ObjectId().toHexString(), content: { en, vi: en } }));
    }
    const answers = questions.map((q, i) => ({ questionId: q.id, candidateAnswer: SAMPLE_ANSWERS[i] ?? '' }));
    results.push(await timeStep('Answer evaluation', run, () => evaluateSafely(provider, questions, answers)));
    console.log('');
  }

  // Tổng hợp
  console.log('=== Tổng hợp (wall-clock, đã gồm retry) ===');
  console.log('Bước               | OK/Tổng | Avg (s) | Min (s) | Max (s) | Avg in tok | Avg out tok | tok/s');
  console.log('-------------------|---------|---------|---------|---------|------------|-------------|------');
  for (const step of ['CV extraction', 'JD extraction', 'Question gen', 'Answer evaluation']) {
    const rs = results.filter((r) => r.step === step);
    const ok = rs.filter((r) => r.ok).length;
    const walls = rs.map((r) => r.wallMs / 1000);
    const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / (a.length || 1);
    const evalMs = rs.reduce((s, r) => s + r.evalMs, 0);
    const outTok = rs.reduce((s, r) => s + r.outputTokens, 0);
    console.log(
      `${step.padEnd(19)}| ${`${ok}/${rs.length}`.padEnd(8)}| ${avg(walls).toFixed(1).padStart(7)} | ` +
        `${Math.min(...walls).toFixed(1).padStart(7)} | ${Math.max(...walls).toFixed(1).padStart(7)} | ` +
        `${avg(rs.map((r) => r.promptTokens)).toFixed(0).padStart(10)} | ${avg(rs.map((r) => r.outputTokens)).toFixed(0).padStart(11)} | ` +
        `${evalMs > 0 ? (outTok / (evalMs / 1000)).toFixed(1) : '-'}`
    );
  }
  const totalAvg = results.reduce((s, r) => s + r.wallMs, 0) / runs / 1000;
  console.log(`\nTổng 1 lượt (CV + JD + sinh câu hỏi + đánh giá): ~${totalAvg.toFixed(1)}s`);

  await mongoose.disconnect().catch(() => undefined);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
