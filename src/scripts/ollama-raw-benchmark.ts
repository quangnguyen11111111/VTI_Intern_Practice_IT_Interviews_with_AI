// Tác dụng: Đo thời gian thô của Ollama theo prompt.
/**
 * Đo thời gian THỰC SỰ Ollama cần cho từng loại prompt (không bị cắt bởi timeout của provider).
 * Gọi /api/chat dạng stream với đúng prompt + options như OllamaAiProvider, in tiến độ định kỳ,
 * rồi kiểm tra output có qua được schema validation của production hay không.
 *
 * Chạy: npx tsx src/scripts/ollama-raw-benchmark.ts [--only=cv,jd,gen,eval]
 */
import 'reflect-metadata';
import { Types } from 'mongoose';
import { getEnv } from '../config/env';
import {
  cvExtractionPrompt,
  jdExtractionPrompt,
  validateCvExtraction,
  validateJdExtraction,
} from '../services/ai/extraction-prompt';
import {
  generationPrompt,
  evaluationPrompt,
  parseProviderJson,
  validateGeneration,
  validateEvaluation,
} from '../services/ai/prompt-security';
import { SAMPLE_CV, SAMPLE_JD, SAMPLE_ANSWERS, FALLBACK_SKILL_CODES } from './ollama-benchmark-fixtures';

const env = getEnv();

interface RawResult {
  name: string;
  wallS: number;
  ttftS: number;
  promptTokens: number;
  promptEvalS: number;
  outTokens: number;
  evalS: number;
  doneReason: string;
  valid: string;
}

async function runRaw(name: string, system: string, user: string, validate: (v: unknown) => unknown): Promise<RawResult> {
  console.log(`\n>>> ${name}: prompt ${system.length + user.length} chars`);
  const start = performance.now();
  const res = await fetch(`${env.OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: env.OLLAMA_MODEL,
      stream: true,
      format: 'json',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      options: { temperature: env.OLLAMA_TEMPERATURE, num_ctx: env.OLLAMA_NUM_CTX, num_predict: env.OLLAMA_MAX_OUTPUT_TOKENS },
    }),
  });
  if (!res.ok || !res.body) throw new Error(`Ollama HTTP ${res.status}`);

  const decoder = new TextDecoder();
  let buf = '';
  let content = '';
  let chunks = 0;
  let ttft = 0;
  let final: Record<string, any> = {};
  let lastLog = performance.now();
  const reader = res.body.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.message?.content) {
        if (!ttft) ttft = performance.now() - start;
        content += msg.message.content;
        chunks++;
      }
      if (msg.done) final = msg;
    }
    if (performance.now() - lastLog > 20000) {
      lastLog = performance.now();
      const el = (performance.now() - start) / 1000;
      console.log(`    ... ${el.toFixed(0)}s, ${chunks} tokens sinh ra (${ttft ? (chunks / (el - ttft / 1000)).toFixed(1) : '-'} tok/s)`);
    }
  }
  const wallS = (performance.now() - start) / 1000;

  let valid = 'OK';
  try {
    validate(parseProviderJson(content));
  } catch (e) {
    valid = `INVALID (${(e as Error).message})`;
  }
  const r: RawResult = {
    name,
    wallS,
    ttftS: ttft / 1000,
    promptTokens: final.prompt_eval_count ?? 0,
    promptEvalS: (final.prompt_eval_duration ?? 0) / 1e9,
    outTokens: final.eval_count ?? chunks,
    evalS: (final.eval_duration ?? 0) / 1e9,
    doneReason: final.done_reason ?? '?',
    valid,
  };
  console.log(
    `<<< ${name}: ${wallS.toFixed(1)}s | TTFT ${r.ttftS.toFixed(1)}s | in ${r.promptTokens} tok (${r.promptEvalS.toFixed(1)}s) | ` +
      `out ${r.outTokens} tok (${r.evalS.toFixed(1)}s, ${(r.outTokens / (r.evalS || 1)).toFixed(1)} tok/s) | done=${r.doneReason} | ${valid}`
  );
  return r;
}

// Một số model nhỏ bọc mảng trong object 1 key — tái hiện bước unwrap của OllamaAiProvider.
function unwrapGeneration(v: unknown) {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    const k = Object.keys(o);
    if (k.length === 1 && Array.isArray(o[k[0]])) return o[k[0]];
  }
  return v;
}

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const only = new Set((onlyArg ? onlyArg.split('=')[1] : 'cv,jd,gen,eval').split(','));
  console.log(`Model ${env.OLLAMA_MODEL} | num_ctx=${env.OLLAMA_NUM_CTX} | num_predict=${env.OLLAMA_MAX_OUTPUT_TOKENS}`);

  const results: RawResult[] = [];
  if (only.has('cv')) {
    const p = cvExtractionPrompt(SAMPLE_CV, FALLBACK_SKILL_CODES);
    results.push(await runRaw('CV extraction', p.systemInstruction, p.userContent, validateCvExtraction));
  }
  if (only.has('jd')) {
    const p = jdExtractionPrompt(SAMPLE_JD, FALLBACK_SKILL_CODES);
    results.push(await runRaw('JD extraction', p.systemInstruction, p.userContent, validateJdExtraction));
  }
  if (only.has('gen')) {
    const p = generationPrompt({
      jobPosition: 'Backend Developer',
      level: 'Middle',
      techStacks: ['Node.js', 'TypeScript', 'MongoDB', 'Redis', 'Docker'],
      jdText: SAMPLE_JD,
    });
    results.push(await runRaw('Question gen', p.systemInstruction, p.userContent, (v) => validateGeneration(unwrapGeneration(v))));
  }
  if (only.has('eval')) {
    const questions = [
      'Explain the Node.js event loop.',
      'How would you optimise a slow MongoDB query?',
      'How do you use Redis for caching?',
      'What are the trade-offs of microservices?',
      'How do you set up CI/CD with Docker?',
    ].map((en) => ({ id: new Types.ObjectId().toHexString(), content: { en, vi: en } }));
    const answers = questions.map((q, i) => ({ questionId: q.id, candidateAnswer: SAMPLE_ANSWERS[i] }));
    const p = evaluationPrompt(questions, answers);
    results.push(
      await runRaw('Answer evaluation', p.systemInstruction, p.userContent, (v) => validateEvaluation(v, p.questions, p.answers))
    );
  }

  console.log('\n=== Tổng hợp ===');
  console.log('Bước               | Tổng (s) | Đọc prompt (s) | Sinh (s) | Out tok | tok/s | done   | Schema');
  for (const r of results) {
    console.log(
      `${r.name.padEnd(19)}| ${r.wallS.toFixed(1).padStart(8)} | ${r.promptEvalS.toFixed(1).padStart(14)} | ${r.evalS
        .toFixed(1)
        .padStart(8)} | ${String(r.outTokens).padStart(7)} | ${(r.outTokens / (r.evalS || 1)).toFixed(1).padStart(5)} | ${r.doneReason.padEnd(6)} | ${r.valid}`
    );
  }
  console.log(`Tổng: ${results.reduce((s, r) => s + r.wallS, 0).toFixed(1)}s`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
