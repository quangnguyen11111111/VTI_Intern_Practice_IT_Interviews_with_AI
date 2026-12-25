// Tác dụng: Học trọng số FitPolicy từ nhãn (FITJ-5), hàm thuần: tham số có ràng buộc (trọng số dương, MUST nặng hơn
//   NICE, khớp đúng ≥ cha/con ≥ liên quan...), hàm mục tiêu MAE + phạt đi xa policy hiện tại, tìm theo lưới từng tham số
//   (nhiều điểm xuất phát, có hạt giống cố định), kiểm chéo bỏ-một-JD. Chạy FitEngine.compute thật nên kết quả dùng được ngay.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.5)
 * ← Được gọi bởi: scripts/fit-learn-weights.ts (npm run metrics:fit-learn-weights). Đầu vào là
 *   docs/metrics/fit-calibration-engine-inputs.json do `fit-calibration -- --frozen ... --save-inputs` ghi (đầu vào
 *   FitEngine của 30 cặp + phán quyết của người phán), nên học 0 token, cùng đầu vào mọi lần.
 * learnPolicy → coordinateDescent (mỗi lượt thử mọi giá trị lưới của từng tham số, giữ giá trị cho mục tiêu thấp nhất)
 *   từ policy hiện tại + R điểm ngẫu nhiên → chooseBlockerMode (theo band hiển thị trên tập học) → policy đề xuất.
 * crossValidateByJd: mỗi lần bỏ một JD ra, học trên 5 JD còn lại, chấm JD bị bỏ: ước lượng sai số trên JD chưa thấy.
 */
import { BLOCKER_MODES, BlockerMode, compute, FitEngineInput, FitPolicyInput, JudgeLevel } from './FitEngine';
import { bandOf, spearman } from './FitCalibration';

export const ENGINE_INPUTS_PATH = 'docs/metrics/fit-calibration-engine-inputs.json';

export interface SavedJudgment {
  requirementId: string;
  level: JudgeLevel;
  listedOnly: boolean;
}

export interface SavedPairInput {
  jdId: string;
  /** Đầu vào FitEngine CHƯA gắn phán quyết, không có policy (bộ học thay policy). */
  input: Omit<FitEngineInput, 'policy'>;
  judgments: SavedJudgment[];
}

export interface EngineInputsFile {
  engineVersion: string;
  judge: unknown;
  asOfYear: number;
  savedAt: string;
  pairs: Record<string, SavedPairInput>;
}

/** Một cặp để học: nhãn (điểm người hoặc nháp) và đầu vào engine (đã / chưa gắn phán quyết tuỳ cách chấm). */
export interface LearnCase {
  pairId: string;
  jdId: string;
  label: number;
  input: Omit<FitEngineInput, 'policy'>;
}

/** Gắn (hoặc không) phán quyết đã lưu vào đầu vào công thức. */
export function caseInput(saved: SavedPairInput, withJudge: boolean): Omit<FitEngineInput, 'policy'> {
  if (!withJudge) return saved.input;
  const byId = new Map(saved.judgments.map((j) => [j.requirementId, j]));
  return {
    ...saved.input,
    requirements: saved.input.requirements.map((r) => {
      const j = byId.get(r.id);
      return j ? { ...r, judged: { level: j.level, listedOnly: j.listedOnly } } : r;
    }),
  };
}

// ------------------------------------------------------------------ tham số
export type ParamKey =
  | 'must'
  | 'domain'
  | 'hierarchy'
  | 'related'
  | 'below1'
  | 'below2'
  | 'plusBonusMax'
  | 'weakest'
  | 'du'
  | 'motPhan'
  | 'chuyenDoi';

export type Theta = Record<ParamKey, number>;

export interface ParamSpec {
  key: ParamKey;
  min: number;
  max: number;
  step: number;
  label: string;
}

/** Khoảng tìm của từng tham số (bước 0,05; điểm cộng PLUS bước 1). */
export const PARAM_SPECS: Record<ParamKey, ParamSpec> = {
  must: { key: 'must', min: 0.4, max: 0.9, step: 0.05, label: 'groupWeights.must' },
  domain: { key: 'domain', min: 0, max: 0.2, step: 0.05, label: 'groupWeights.domain' },
  hierarchy: { key: 'hierarchy', min: 0.3, max: 1, step: 0.05, label: 'matchStrength.HIERARCHY' },
  related: { key: 'related', min: 0, max: 0.8, step: 0.05, label: 'matchStrength.RELATED' },
  below1: { key: 'below1', min: 0.5, max: 1, step: 0.05, label: 'seniorityFactor.below1' },
  below2: { key: 'below2', min: 0.3, max: 1, step: 0.05, label: 'seniorityFactor.below2OrMore' },
  plusBonusMax: { key: 'plusBonusMax', min: 0, max: 10, step: 1, label: 'plusBonusMax' },
  weakest: { key: 'weakest', min: 0, max: 0.8, step: 0.05, label: 'mustWeakestWeight' },
  du: { key: 'du', min: 0.7, max: 1, step: 0.05, label: 'judgeLevelMatch.DU' },
  motPhan: { key: 'motPhan', min: 0.1, max: 1, step: 0.05, label: 'judgeLevelMatch.MOT_PHAN' },
  chuyenDoi: { key: 'chuyenDoi', min: 0, max: 0.8, step: 0.05, label: 'judgeLevelMatch.CHUYEN_DOI' },
};

const round = (v: number) => Math.round(v * 1000) / 1000;

export function thetaFromPolicy(policy: FitPolicyInput): Theta {
  return {
    must: policy.groupWeights.must,
    domain: policy.groupWeights.domain,
    hierarchy: policy.matchStrength.HIERARCHY,
    related: policy.matchStrength.RELATED,
    below1: policy.seniorityFactor.below1,
    below2: policy.seniorityFactor.below2OrMore,
    plusBonusMax: policy.plusBonusMax ?? 5,
    weakest: policy.mustWeakestWeight ?? 0,
    du: policy.judgeLevelMatch?.DU ?? 1,
    motPhan: policy.judgeLevelMatch?.MOT_PHAN ?? 0.6,
    chuyenDoi: policy.judgeLevelMatch?.CHUYEN_DOI ?? 0.45,
  };
}

/** Ghép tham số vào policy gốc; NICE = 1 − MUST − domain (tổng trọng số nhóm luôn bằng 1). */
export function policyFromTheta(base: FitPolicyInput, theta: Theta, blockerMode?: BlockerMode): FitPolicyInput {
  return {
    ...base,
    groupWeights: { must: round(theta.must), nice: round(1 - theta.must - theta.domain), domain: round(theta.domain) },
    matchStrength: { ...base.matchStrength, HIERARCHY: round(theta.hierarchy), RELATED: round(theta.related) },
    seniorityFactor: { ...base.seniorityFactor, below1: round(theta.below1), below2OrMore: round(theta.below2) },
    plusBonusMax: round(theta.plusBonusMax),
    mustWeakestWeight: round(theta.weakest),
    judgeLevelMatch: { DU: round(theta.du), MOT_PHAN: round(theta.motPhan), CHUYEN_DOI: round(theta.chuyenDoi) },
    ...(blockerMode ? { blockerMode } : {}),
  };
}

/**
 * Ràng buộc: NICE ≥ 0 và MUST nặng hơn NICE; khớp đúng (EXACT) ≥ cha/con ≥ liên quan; CV thấp hơn 2 bậc không được
 * điểm hơn thấp hơn 1 bậc; mức người phán giảm dần DU ≥ MOT_PHAN ≥ CHUYEN_DOI.
 */
export function feasible(theta: Theta, exact = 1): boolean {
  const nice = 1 - theta.must - theta.domain;
  return (
    nice >= -1e-9 &&
    theta.must > nice &&
    theta.hierarchy <= exact + 1e-9 &&
    theta.related <= theta.hierarchy + 1e-9 &&
    theta.below2 <= theta.below1 + 1e-9 &&
    theta.below1 <= 1 + 1e-9 &&
    theta.chuyenDoi <= theta.motPhan + 1e-9 &&
    theta.motPhan <= theta.du + 1e-9
  );
}

// ------------------------------------------------------------------ chỉ số
export interface CaseScore {
  pairId: string;
  label: number;
  score: number;
  band: string;
}

export function scoreCases(cases: LearnCase[], policy: FitPolicyInput): CaseScore[] {
  return cases.map((c) => {
    const result = compute({ ...c.input, policy });
    return { pairId: c.pairId, label: c.label, score: result.score, band: result.band };
  });
}

export interface Metrics {
  n: number;
  mae: number;
  bias: number;
  spearman: number | null;
  /** Band hiển thị (đã hạ bậc nếu có blocker) trùng band suy từ nhãn. */
  bandAgree: number;
}

export function metricsOf(scores: CaseScore[], bands: FitPolicyInput['bands']): Metrics {
  if (scores.length === 0) return { n: 0, mae: NaN, bias: NaN, spearman: null, bandAgree: NaN };
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  return {
    n: scores.length,
    mae: mean(scores.map((s) => Math.abs(s.score - s.label))),
    bias: mean(scores.map((s) => s.score - s.label)),
    spearman: scores.length >= 3 ? spearman(scores.map((s) => s.score), scores.map((s) => s.label)) : null,
    bandAgree: mean(scores.map((s) => (s.band === bandOf(s.label, bands) ? 1 : 0))),
  };
}

// ------------------------------------------------------------------ học
export interface LearnOptions {
  /** Tham số được học; tham số khác giữ như policy gốc. */
  params: ParamKey[];
  /** Phạt đi xa policy gốc: λ × Σ |θ − θ0| / (max − min). 1 = đi hết khoảng của một tham số tốn 1 điểm MAE. */
  lambda?: number;
  /** Số điểm xuất phát ngẫu nhiên ngoài policy gốc. */
  restarts?: number;
  maxSweeps?: number;
  seed?: number;
}

export interface LearnResult {
  theta: Theta;
  blockerMode: BlockerMode;
  policy: FitPolicyInput;
  objective: number;
  train: Metrics;
}

/** Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32): cùng hạt giống → cùng kết quả học. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gridOf = (spec: ParamSpec) => {
  const values: number[] = [];
  for (let v = spec.min; v <= spec.max + 1e-9; v += spec.step) values.push(round(v));
  return values;
};

export function objectiveOf(
  cases: LearnCase[],
  base: FitPolicyInput,
  theta: Theta,
  theta0: Theta,
  params: ParamKey[],
  lambda: number
): number {
  const policy = policyFromTheta(base, theta);
  const scores = scoreCases(cases, policy);
  const mae = scores.reduce((s, c) => s + Math.abs(c.score - c.label), 0) / scores.length;
  const penalty = params.reduce((s, k) => s + Math.abs(theta[k] - theta0[k]) / (PARAM_SPECS[k].max - PARAM_SPECS[k].min), 0);
  return mae + lambda * penalty;
}

function coordinateDescent(
  cases: LearnCase[],
  base: FitPolicyInput,
  start: Theta,
  theta0: Theta,
  params: ParamKey[],
  lambda: number,
  maxSweeps: number
): { theta: Theta; objective: number } {
  let theta = { ...start };
  let best = objectiveOf(cases, base, theta, theta0, params, lambda);
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let improved = false;
    for (const key of params) {
      for (const value of gridOf(PARAM_SPECS[key])) {
        if (value === theta[key]) continue;
        const candidate = { ...theta, [key]: value };
        if (!feasible(candidate, base.matchStrength.EXACT)) continue;
        const objective = objectiveOf(cases, base, candidate, theta0, params, lambda);
        if (objective < best - 1e-9) {
          best = objective;
          theta = candidate;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return { theta, objective: best };
}

function randomTheta(theta0: Theta, params: ParamKey[], random: () => number, exact: number): Theta {
  for (let attempt = 0; attempt < 200; attempt++) {
    const theta = { ...theta0 };
    for (const key of params) {
      const grid = gridOf(PARAM_SPECS[key]);
      theta[key] = grid[Math.floor(random() * grid.length)];
    }
    if (feasible(theta, exact)) return theta;
  }
  return { ...theta0 };
}

/** Blocker hạ band hay không: chọn theo tỉ lệ trùng band hiển thị trên tập học; hoà thì giữ cách cũ (DOWNGRADE_BAND). */
export function chooseBlockerMode(cases: LearnCase[], policy: FitPolicyInput): BlockerMode {
  let best: { mode: BlockerMode; agree: number } | null = null;
  for (const mode of BLOCKER_MODES) {
    const agree = metricsOf(scoreCases(cases, { ...policy, blockerMode: mode }), policy.bands).bandAgree;
    if (!best || agree > best.agree + 1e-9) best = { mode, agree };
  }
  return best!.mode;
}

export function learnPolicy(cases: LearnCase[], base: FitPolicyInput, options: LearnOptions): LearnResult {
  const lambda = options.lambda ?? 1;
  const restarts = options.restarts ?? 6;
  const maxSweeps = options.maxSweeps ?? 6;
  const random = seededRandom(options.seed ?? 20261223);
  const theta0 = thetaFromPolicy(base);
  const exact = base.matchStrength.EXACT;
  const starts = [theta0, ...Array.from({ length: restarts }, () => randomTheta(theta0, options.params, random, exact))];
  let best: { theta: Theta; objective: number } | null = null;
  for (const start of starts) {
    const found = coordinateDescent(cases, base, start, theta0, options.params, lambda, maxSweeps);
    if (!best || found.objective < best.objective - 1e-9) best = found;
  }
  const scorePolicy = policyFromTheta(base, best!.theta);
  const blockerMode = chooseBlockerMode(cases, scorePolicy);
  const policy = { ...scorePolicy, blockerMode };
  return { theta: best!.theta, blockerMode, policy, objective: best!.objective, train: metricsOf(scoreCases(cases, policy), base.bands) };
}

export interface FoldResult {
  heldOutJd: string;
  theta: Theta;
  blockerMode: BlockerMode;
  predictions: CaseScore[];
}

/**
 * Kiểm chéo bỏ-một-JD: với mỗi JD, học trên các cặp của JD khác (`train`), chấm các cặp của JD bị bỏ (`evaluate`, có
 * thể gồm cả cặp không dùng để học). Trả dự đoán ngoài tập học của mọi cặp cần chấm.
 */
export function crossValidateByJd(
  train: LearnCase[],
  evaluate: LearnCase[],
  base: FitPolicyInput,
  options: LearnOptions
): FoldResult[] {
  const jds = Array.from(new Set(evaluate.map((c) => c.jdId))).sort();
  return jds.map((jd) => {
    const learned = learnPolicy(train.filter((c) => c.jdId !== jd), base, options);
    return {
      heldOutJd: jd,
      theta: learned.theta,
      blockerMode: learned.blockerMode,
      predictions: scoreCases(evaluate.filter((c) => c.jdId === jd), learned.policy),
    };
  });
}
