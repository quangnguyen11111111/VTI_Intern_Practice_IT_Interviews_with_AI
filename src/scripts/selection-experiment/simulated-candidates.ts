// Tác dụng: Thực nghiệm P6-B: ứng viên mô phỏng (vector năng lực θ[kỹ năng] ∈ [0,1], CV tự khai) và hàm sinh điểm
//   score(q) = 10 · σ(k · (θ[q] − b(độ khó))) + nhiễu Gauss. Mọi số ngẫu nhiên lấy từ seed nên chạy lại ra y hệt.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục "Thực nghiệm chọn câu hỏi")
 * ← Được dùng bởi: strategies.ts, harness.ts, tests/experiments/selection-experiment.unit.test.ts.
 * Mô hình (kiểu IRT 1 tham số, đơn giản hoá):
 *   b(d)        = 0,15 + 0,175 · (d − 1)          độ khó 1 → 0,15 … độ khó 5 → 0,85 (cùng thang với θ)
 *   θ[q]        = trung bình θ của các kỹ năng câu q kiểm tra
 *   P(q)        = 1 / (1 + e^(−8 · (θ[q] − b(d))))
 *   score(q)    = kẹp(10 · P(q) + N(0; 1), 0, 10), làm tròn 0,5 điểm
 *   Nhiễu lấy theo (seed, ứng viên, mã câu, buổi): cùng ứng viên trả lời cùng câu ở cùng buổi thì ra cùng điểm
 *   dù chiến lược nào hỏi → so sánh công bằng giữa 3 chiến lược.
 * Ứng viên: năng lực nền ~ U(0,2; 0,9), mỗi kỹ năng = kẹp(nền + N(0; 0,2)); "lỗ hổng" = kỹ năng có θ < 0,4.
 *   CV tự khai kỹ năng khi θ + N(0; 0,15) ≥ 0,5 (có người khai quá, có người khai thiếu), dùng cho ngữ cảnh JD/CV
 *   của chiến lược ADAPTIVE giống luồng thật (Fit báo kỹ năng JD mà CV không ghi).
 */
export const GAP_THRESHOLD = 0.4;
export const SCORE_SLOPE = 8;
export const NOISE_SD = 1;

export interface SimCandidate {
  id: number;
  base: number;
  theta: Map<string, number>;
  cvSkills: Set<string>;
}

// FNV-1a 32 bit: bam chuoi thanh seed so nguyen, on dinh tren moi may.
export function hashSeed(...parts: Array<string | number>): number {
  let hash = 0x811c9dc5;
  const text = parts.join('|');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

// mulberry32: PRNG nho, du tot cho mo phong; khong dung Math.random de chay lai ra y het.
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Box-Muller.
export function gaussian(rng: () => number): number {
  const u = Math.max(rng(), 1e-12);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export const difficultyB = (difficulty: number) => 0.15 + 0.175 * (difficulty - 1);

export function generateCandidates(skills: string[], count: number, seed: number): SimCandidate[] {
  const rng = mulberry32(hashSeed('candidates', seed));
  return Array.from({ length: count }, (_, id) => {
    const base = 0.2 + rng() * 0.7;
    const theta = new Map<string, number>();
    const cvSkills = new Set<string>();
    for (const skill of skills) {
      const value = clamp(base + gaussian(rng) * 0.2, 0, 1);
      theta.set(skill, Math.round(value * 1000) / 1000);
      if (value + gaussian(rng) * 0.15 >= 0.5) cvSkills.add(skill);
    }
    return { id, base, theta, cvSkills };
  });
}

export function thetaOf(candidate: SimCandidate, skills: string[]): number {
  if (skills.length === 0) return candidate.base;
  return skills.reduce((sum, skill) => sum + (candidate.theta.get(skill) ?? candidate.base), 0) / skills.length;
}

export function expectedScore(theta: number, difficulty: number): number {
  return 10 / (1 + Math.exp(-SCORE_SLOPE * (theta - difficultyB(difficulty))));
}

export function simulateScore(
  candidate: SimCandidate,
  question: { code: string; skills: string[]; difficulty: number },
  sessionIndex: number,
  seed: number
): number {
  const rng = mulberry32(hashSeed('answer', seed, candidate.id, question.code, sessionIndex));
  const raw = expectedScore(thetaOf(candidate, question.skills), question.difficulty) + gaussian(rng) * NOISE_SD;
  return Math.round(clamp(raw, 0, 10) * 2) / 2;
}

export function gapSkills(candidate: SimCandidate): string[] {
  return [...candidate.theta.entries()].filter(([, value]) => value < GAP_THRESHOLD).map(([skill]) => skill);
}
