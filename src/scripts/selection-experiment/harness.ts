// Tác dụng: Thực nghiệm P6-B: chạy cả 3 chiến lược chọn câu trên CÙNG ứng viên mô phỏng, cùng kho câu, cùng seed,
//   lặp nhiều lần; gộp 5 chỉ số (trung bình ± độ lệch chuẩn, chênh lệch cặp có khoảng tin cậy 95%) và dựng báo cáo.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.16 "Thực nghiệm chọn câu hỏi")
 * ← Được gọi từ: scripts/selection-experiment.ts (npm run metrics:selection-experiment), tests/experiments.
 * → Gọi tới: simulated-candidates.ts (ứng viên, điểm), strategies.ts (chọn câu), metrics.ts (5 chỉ số).
 * Một lần lặp (seed r): với mỗi vị trí (FE / BE / QA, kho = 15 câu biên soạn C2 của vị trí đó), sinh N ứng viên;
 *   mỗi ứng viên làm S buổi liên tiếp với từng chiến lược; tính chỉ số từng ứng viên rồi lấy trung bình của lần lặp.
 * Gộp qua R lần lặp: trung bình ± độ lệch chuẩn của R giá trị; chênh lệch ADAPTIVE − X theo cặp (cùng seed) kèm
 *   khoảng tin cậy 95% (t, R − 1 bậc tự do).
 */
import { CURATED_QUESTIONS, CuratedRole } from '../../seeds/question-bank-curated.data';
import { generateCandidates, simulateScore } from './simulated-candidates';
import { AskedQuestion, BankQuestion, runSession, SelectionStrategy, STRATEGIES, toBankQuestion } from './strategies';
import { candidateMetrics, HIGHER_IS_BETTER, MetricName, METRICS } from './metrics';
import { DEFAULT_PRIORITY_WEIGHTS, PriorityWeights } from '../../services/selection/types';

export const ROLES: CuratedRole[] = ['FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'QA_ENGINEER'];

export interface ExperimentOptions {
  candidates: number; // N moi vi tri
  sessions: number; // S buoi moi ung vien
  repeats: number; // R lan lap (seed 1..R)
  baseSeed?: number;
}

export const DEFAULT_OPTIONS: ExperimentOptions = { candidates: 50, sessions: 3, repeats: 20, baseSeed: 20261215 };

// values[strategy][metric] = R gia tri (moi lan lap mot gia tri trung binh).
export type RepeatValues = Record<SelectionStrategy, Record<MetricName, number[]>>;

export interface ExperimentResult {
  options: ExperimentOptions;
  values: RepeatValues;
  // Phan tich do nhay: ADAPTIVE voi phat cau da hoi gan day cao hon (khong phai production).
  ablation: { recencyPenalty: number; values: Record<MetricName, number[]> };
  bankSize: Record<string, { questions: number; skills: number }>;
}

// Phat cau gan day > trong so diem yeu (1,0): cau tra loi kem khong con thang duoc phat lap lai nguyen cau.
export const ABLATION_RECENCY_PENALTY = 1.5;

const mean = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : NaN);
const sd = (values: number[]) => {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1));
};

export function bankOf(role: CuratedRole): BankQuestion[] {
  return CURATED_QUESTIONS.filter((q) => q.role === role).map(toBankQuestion);
}

export function runCandidate(
  strategy: SelectionStrategy,
  bank: BankQuestion[],
  candidate: ReturnType<typeof generateCandidates>[number],
  sessions: number,
  seed: number,
  weights?: PriorityWeights
) {
  const history: AskedQuestion[] = [];
  for (let session = 0; session < sessions; session += 1) {
    const asked = runSession(strategy, {
      bank,
      candidate,
      session,
      history: [...history],
      seed,
      answer: (question) => simulateScore(candidate, question, session, seed),
      weights,
    });
    history.push(...asked);
  }
  return history;
}

export function runExperiment(options: ExperimentOptions = DEFAULT_OPTIONS): ExperimentResult {
  const values = Object.fromEntries(
    STRATEGIES.map((s) => [s, Object.fromEntries(METRICS.map((m) => [m, [] as number[]]))])
  ) as RepeatValues;
  const ablationWeights: PriorityWeights = { ...DEFAULT_PRIORITY_WEIGHTS, recencyPenalty: ABLATION_RECENCY_PENALTY };
  const ablation = Object.fromEntries(METRICS.map((m) => [m, [] as number[]])) as Record<MetricName, number[]>;
  const bankSize: ExperimentResult['bankSize'] = {};
  for (const role of ROLES) {
    const bank = bankOf(role);
    bankSize[role] = { questions: bank.length, skills: new Set(bank.flatMap((q) => q.skills)).size };
  }

  for (let repeat = 1; repeat <= options.repeats; repeat += 1) {
    const seed = (options.baseSeed ?? 0) + repeat;
    const perStrategy = Object.fromEntries(
      STRATEGIES.map((s) => [s, Object.fromEntries(METRICS.map((m) => [m, [] as number[]]))])
    ) as RepeatValues;
    const perAblation = Object.fromEntries(METRICS.map((m) => [m, [] as number[]])) as Record<MetricName, number[]>;
    for (const role of ROLES) {
      const bank = bankOf(role);
      const roleSkills = [...new Set(bank.flatMap((q) => q.skills))];
      const candidates = generateCandidates(roleSkills, options.candidates, seed + role.length * 7919);
      for (const candidate of candidates) {
        for (const strategy of STRATEGIES) {
          const metrics = candidateMetrics(candidate, roleSkills, runCandidate(strategy, bank, candidate, options.sessions, seed));
          for (const metric of METRICS) {
            const value = metrics[metric];
            if (value !== null) perStrategy[strategy][metric].push(value);
          }
        }
        const tuned = candidateMetrics(candidate, roleSkills, runCandidate('ADAPTIVE', bank, candidate, options.sessions, seed, ablationWeights));
        for (const metric of METRICS) {
          const value = tuned[metric];
          if (value !== null) perAblation[metric].push(value);
        }
      }
    }
    for (const strategy of STRATEGIES) {
      for (const metric of METRICS) values[strategy][metric].push(mean(perStrategy[strategy][metric]));
    }
    for (const metric of METRICS) ablation[metric].push(mean(perAblation[metric]));
  }
  return { options, values, ablation: { recencyPenalty: ABLATION_RECENCY_PENALTY, values: ablation }, bankSize };
}

// t(0,975; df) cho df nho; df lon dung 1,96.
const T975: Record<number, number> = { 1: 12.71, 2: 4.3, 3: 3.18, 4: 2.78, 5: 2.57, 9: 2.26, 14: 2.14, 19: 2.09, 29: 2.05 };
function tCritical(df: number): number {
  const keys = Object.keys(T975).map(Number).sort((a, b) => a - b);
  const key = keys.find((k) => k >= df) ?? Infinity;
  return Number.isFinite(key) ? T975[key] : 1.96;
}

export function pairedDiff(a: number[], b: number[]) {
  const diffs = a.map((value, i) => value - b[i]);
  const m = mean(diffs);
  const half = diffs.length > 1 ? (tCritical(diffs.length - 1) * sd(diffs)) / Math.sqrt(diffs.length) : 0;
  return { mean: m, low: m - half, high: m + half };
}

const LABEL: Record<MetricName, string> = {
  skillCoverage: 'Độ phủ kỹ năng (Skill coverage)',
  repetitionRate: 'Tỉ lệ lặp câu giữa các buổi (Repetition rate)',
  difficultyFit: 'Lệch độ khó so với năng lực (Difficulty fit)',
  gapDetection: 'Phát hiện lỗ hổng (Gap detection)',
  estimationError: 'Sai số ước lượng năng lực (Estimation error)',
};
const fmt = (value: number, digits = 3) => (Number.isFinite(value) ? value.toFixed(digits) : '—');

export function buildExperimentReport(result: ExperimentResult): string {
  const { options, values } = result;
  const lines: string[] = [];
  lines.push('# Thực nghiệm so sánh chiến lược chọn câu hỏi: Random / Fixed / Adaptive (P6-B)');
  lines.push('');
  lines.push('> File sinh tự động bởi `npm run metrics:selection-experiment` (code: `src/scripts/selection-experiment/`). Không sửa tay. 0 token, không cần DB; chạy lại cùng tham số ra y hệt.');
  lines.push('');
  lines.push('## Thiết kế');
  lines.push('');
  lines.push(`- **Kho câu hỏi:** 45 câu biên soạn đã duyệt (C2), chạy riêng từng vị trí: ${ROLES.map((r) => `${r} ${result.bankSize[r].questions} câu / ${result.bankSize[r].skills} kỹ năng`).join('; ')}.`);
  lines.push(`- **Ứng viên mô phỏng:** ${options.candidates} ứng viên mỗi vị trí, năng lực θ[kỹ năng] ∈ [0,1] (nền ~ U(0,2; 0,9) + N(0; 0,2) mỗi kỹ năng); lỗ hổng = θ < 0,4; CV tự khai kỹ năng khi θ + N(0; 0,15) ≥ 0,5.`);
  lines.push('- **Điểm câu trả lời:** `score = kẹp(10 · σ(8 · (θ[câu] − b(độ khó))) + N(0; 1), 0, 10)`, `b(d) = 0,15 + 0,175·(d − 1)`. Nhiễu cố định theo (seed, ứng viên, câu, buổi) nên cùng câu ra cùng điểm dù chiến lược nào hỏi.');
  lines.push(`- **Một ứng viên** làm **${options.sessions} buổi liên tiếp**, mỗi buổi ${'`QUESTION_COUNT`'} = 5 câu (vòng luyện tập).`);
  lines.push('- **Chiến lược:** RANDOM (xáo trộn kho); FIXED (một bộ cố định theo ô độ khó của blueprint mặc định, buổi nào cũng vậy); ADAPTIVE (**đúng hàm chọn câu của phỏng vấn hội thoại**: `computeScoredCandidates` + `fillOneSlot` + `AdaptivePlanner.replan`, có điểm yếu từ lịch sử, phạt câu đã hỏi gần đây, ngữ cảnh JD/CV).');
  lines.push(`- **Lặp:** ${options.repeats} lần (seed ${(options.baseSeed ?? 0) + 1}…${(options.baseSeed ?? 0) + options.repeats}), cả 3 chiến lược trên cùng ứng viên. Mỗi lần lặp cho một giá trị trung bình trên ${options.candidates * ROLES.length} ứng viên; bảng dưới là trung bình ± độ lệch chuẩn của ${options.repeats} giá trị đó.`);
  lines.push('');
  lines.push('## Kết quả');
  lines.push('');
  lines.push('| Chỉ số | Tốt hơn khi | RANDOM | FIXED | ADAPTIVE | Tốt nhất |');
  lines.push('|---|---|---|---|---|---|');
  for (const metric of METRICS) {
    const cells = [...['RANDOM', 'FIXED', 'ADAPTIVE'] as SelectionStrategy[]].map((s) => ({ s, m: mean(values[s][metric]), d: sd(values[s][metric]) }));
    const best = [...cells].sort((a, b) => (HIGHER_IS_BETTER[metric] ? b.m - a.m : a.m - b.m))[0].s;
    lines.push(`| ${LABEL[metric]} | ${HIGHER_IS_BETTER[metric] ? 'cao' : 'thấp'} | ${cells.map((c) => `${fmt(c.m)} ± ${fmt(c.d)}`).join(' | ')} | ${best} |`);
  }
  lines.push('');
  lines.push('### Chênh lệch theo cặp (ADAPTIVE − chiến lược khác, cùng seed), khoảng tin cậy 95%');
  lines.push('');
  lines.push('| Chỉ số | ADAPTIVE − RANDOM | ADAPTIVE − FIXED |');
  lines.push('|---|---|---|');
  for (const metric of METRICS) {
    const cell = (other: SelectionStrategy) => {
      const d = pairedDiff(values.ADAPTIVE[metric], values[other][metric]);
      const significant = d.low > 0 || d.high < 0;
      const better = significant && (HIGHER_IS_BETTER[metric] ? d.mean > 0 : d.mean < 0);
      const tag = !significant ? 'không khác biệt rõ' : better ? 'ADAPTIVE tốt hơn' : 'ADAPTIVE kém hơn';
      return `${fmt(d.mean)} [${fmt(d.low)}; ${fmt(d.high)}] (${tag})`;
    };
    lines.push(`| ${LABEL[metric]} | ${cell('RANDOM')} | ${cell('FIXED')} |`);
  }
  lines.push('');
  lines.push(`### Phân tích độ nhạy: ADAPTIVE với phạt câu đã hỏi gần đây = ${result.ablation.recencyPenalty} (production: ${DEFAULT_PRIORITY_WEIGHTS.recencyPenalty})`);
  lines.push('');
  lines.push(`Trong công thức ưu tiên, trọng số "kỹ năng yếu" (${DEFAULT_PRIORITY_WEIGHTS.weaknessMatch}) lớn hơn phạt "câu đã hỏi gần đây" (${DEFAULT_PRIORITY_WEIGHTS.recencyPenalty}), nên câu trả lời kém dễ bị hỏi lại **nguyên câu** ở buổi sau. Chạy lại ADAPTIVE trên cùng ứng viên, cùng seed, chỉ đổi trọng số phạt (không đổi production):`);
  lines.push('');
  lines.push('| Chỉ số | ADAPTIVE (production) | ADAPTIVE (phạt lặp cao hơn) | Chênh lệch [KTC 95%] |');
  lines.push('|---|---|---|---|');
  for (const metric of METRICS) {
    const d = pairedDiff(result.ablation.values[metric], values.ADAPTIVE[metric]);
    lines.push(`| ${LABEL[metric]} | ${fmt(mean(values.ADAPTIVE[metric]))} | ${fmt(mean(result.ablation.values[metric]))} | ${fmt(d.mean)} [${fmt(d.low)}; ${fmt(d.high)}] |`);
  }
  lines.push('');
  lines.push('## Cách đọc và giới hạn');
  lines.push('');
  lines.push('- Các chỉ số tính trên **cả vòng luyện** của một ứng viên (độ phủ, lỗ hổng, sai số ước lượng tính sau buổi cuối; lặp câu tính từ buổi 2).');
  lines.push('- Khoảng tin cậy không chứa 0 thì coi là khác biệt rõ. Độ lệch chuẩn đo độ dao động giữa các lần lặp (seed khác → ứng viên khác).');
  lines.push('- **Ứng viên là mô phỏng**: hàm sinh điểm là giả định (IRT đơn giản), không phải người thật. Thực nghiệm so sánh **thuật toán chọn câu** khi biết đáp án đúng (θ), không đo chất lượng câu hỏi hay trải nghiệm.');
  lines.push('- ADAPTIVE ở đây thiếu hai phần của luồng thật: câu nối tiếp và tín hiệu "kỹ năng đã thể hiện" lấy từ văn bản câu trả lời; độ phủ ý chính được thay bằng điểm / 10.');
  lines.push('- Kho mỗi vị trí chỉ 15 câu, 3 buổi × 5 câu = vừa hết kho, nên về lý thuyết có thể không lặp câu nào; ADAPTIVE vẫn lặp ~46% vì trọng số điểm yếu thắng phạt lặp (xem phân tích độ nhạy), và ở độ khó cao kho chỉ có 1–2 câu mỗi mức. Kho lớn hơn sẽ làm tỉ lệ lặp của mọi chiến lược giảm.');
  lines.push('');
  return lines.join('\n');
}
