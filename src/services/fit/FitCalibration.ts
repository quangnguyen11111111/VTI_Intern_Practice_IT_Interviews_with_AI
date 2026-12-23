// Tác dụng: Tính sai số giữa điểm engine và điểm người chấm, và (FITJ-2) độ đồng ý theo từng yêu cầu JD (thang
//   DU / MOT_PHAN / CHUYEN_DOI / KHONG_CO, kappa có trọng số); dùng bởi script calibration.
// Calibration metrics for FitEngine against human-rated CV–JD pairs (design doc §13.1). Pure.
import { FitBand, JUDGE_LEVEL_RANK, JudgeLevel, MatchVia, RequirementStatus } from './FitEngine';

export interface CalibrationRow {
  pairId: string;
  engineScore: number;
  /** One score (0–100) per human rater. */
  humanScores: number[];
}

export interface CalibrationReport {
  pairCount: number;
  /** Mean |engine − mean(human)|, in score points. */
  mae: number;
  /** Rank correlation between engine and mean human score (−1..1); null with < 3 pairs. */
  spearman: number | null;
  /** Share of pairs where the engine band equals the band of the mean human score. */
  bandAgreement: number;
  /** Mean |rater − rater| over all rater pairs: the noise floor the engine cannot beat. */
  interRaterMae: number | null;
  worstPairs: { pairId: string; engineScore: number; humanMean: number; error: number }[];
}

const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;

// Average ranks for ties, so two equal human scores do not get an arbitrary order.
function ranks(values: number[]): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const result = new Array<number>(values.length);
  let k = 0;
  while (k < order.length) {
    let end = k;
    while (end + 1 < order.length && order[end + 1].v === order[k].v) end++;
    const averageRank = (k + end) / 2 + 1;
    for (let j = k; j <= end; j++) result[order[j].i] = averageRank;
    k = end + 1;
  }
  return result;
}

export function spearman(a: number[], b: number[]): number | null {
  if (a.length !== b.length || a.length < 3) return null;
  const ra = ranks(a);
  const rb = ranks(b);
  const ma = mean(ra);
  const mb = mean(rb);
  let cov = 0;
  let va = 0;
  let vb = 0;
  for (let i = 0; i < ra.length; i++) {
    cov += (ra[i] - ma) * (rb[i] - mb);
    va += (ra[i] - ma) ** 2;
    vb += (rb[i] - mb) ** 2;
  }
  if (va === 0 || vb === 0) return null;
  return cov / Math.sqrt(va * vb);
}

export function bandOf(score: number, bands: { STRONG: number; MODERATE: number; STRETCH: number }): FitBand {
  if (score >= bands.STRONG) return 'STRONG';
  if (score >= bands.MODERATE) return 'MODERATE';
  if (score >= bands.STRETCH) return 'STRETCH';
  return 'MISMATCH';
}

export function calibrationReport(
  rows: CalibrationRow[],
  bands: { STRONG: number; MODERATE: number; STRETCH: number }
): CalibrationReport {
  const rated = rows.filter((r) => r.humanScores.length > 0);
  if (rated.length === 0) {
    return { pairCount: 0, mae: 0, spearman: null, bandAgreement: 0, interRaterMae: null, worstPairs: [] };
  }

  const humanMeans = rated.map((r) => mean(r.humanScores));
  const errors = rated.map((r, i) => Math.abs(r.engineScore - humanMeans[i]));

  const raterDiffs = rated.flatMap((r) =>
    r.humanScores.flatMap((s, i) => r.humanScores.slice(i + 1).map((t) => Math.abs(s - t)))
  );

  return {
    pairCount: rated.length,
    mae: mean(errors),
    spearman: spearman(
      rated.map((r) => r.engineScore),
      humanMeans
    ),
    bandAgreement: mean(rated.map((r, i) => (bandOf(r.engineScore, bands) === bandOf(humanMeans[i], bands) ? 1 : 0))),
    interRaterMae: raterDiffs.length > 0 ? mean(raterDiffs) : null,
    worstPairs: rated
      .map((r, i) => ({ pairId: r.pairId, engineScore: r.engineScore, humanMean: humanMeans[i], error: errors[i] }))
      .sort((x, y) => y.error - x.error)
      .slice(0, 5),
  };
}

// ------------------------------------------------------------------ F-17: bộ dữ liệu hiệu chuẩn (scripts/fit-calibration.ts)

export interface HumanRating {
  pairId: string;
  rater: string;
  score: number;
}

/** Đọc CSV nhãn người `pairId,rater,score,note` (dòng đầu là tiêu đề). Bỏ dòng chưa có điểm hoặc điểm ngoài 0–100. */
export function parseHumanRatings(csv: string): HumanRating[] {
  return csv
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(','))
    .filter((cols) => cols.length >= 3 && cols[0].trim() !== '' && cols[2].trim() !== '')
    .map((cols) => ({ pairId: cols[0].trim(), rater: cols[1].trim(), score: Number(cols[2]) }))
    .filter((r) => Number.isFinite(r.score) && r.score >= 0 && r.score <= 100);
}

/**
 * Hai CV cùng một JD, nhãn chênh nhau ≥ minGap: engine có xếp đúng thứ tự như nhãn không (engine bằng nhau tính là sai).
 * Không phụ thuộc thang điểm tuyệt đối, nên vẫn có nghĩa khi engine lệch đều lên / xuống so với người chấm.
 */
export function withinJdOrderAgreement(
  pairs: { pairId: string; jdId: string }[],
  label: (pairId: string) => number | undefined,
  engine: (pairId: string) => number | undefined,
  minGap: number
): { agree: number; total: number } {
  let agree = 0;
  let total = 0;
  for (let i = 0; i < pairs.length; i++) {
    for (let j = i + 1; j < pairs.length; j++) {
      const a = pairs[i];
      const b = pairs[j];
      if (a.jdId !== b.jdId) continue;
      const la = label(a.pairId);
      const lb = label(b.pairId);
      const ea = engine(a.pairId);
      const eb = engine(b.pairId);
      if (la === undefined || lb === undefined || ea === undefined || eb === undefined) continue;
      if (Math.abs(la - lb) < minGap) continue;
      total++;
      if (Math.sign(la - lb) === Math.sign(ea - eb)) agree++;
    }
  }
  return { agree, total };
}

// ------------------------------------------------------------------ FITJ-2: nhãn theo TỪNG yêu cầu JD

/**
 * Mức đáp ứng một yêu cầu JD. Cùng một thang cho người chấm (phiếu chấm theo yêu cầu) và cho người phán AI (FITJ-3):
 * DU = có bằng chứng dùng thật, đủ số năm; MOT_PHAN = đúng kỹ năng nhưng thiếu năm / chỉ học / dự án nhỏ;
 * CHUYEN_DOI = chưa có, nhưng có kỹ năng tương đương chuyển sang được (Vue cho React); KHONG_CO; KHONG_XET = CV không
 * thể chứng minh (kỹ năng mềm), không đưa vào phép so.
 */
export type RequirementLevel = JudgeLevel | 'KHONG_XET';
export const REQUIREMENT_LEVELS: RequirementLevel[] = ['DU', 'MOT_PHAN', 'CHUYEN_DOI', 'KHONG_CO', 'KHONG_XET'];

/** Thứ bậc để tính kappa có trọng số: có đúng kỹ năng (dù một phần) xếp trên có kỹ năng tương đương. */
export const REQUIREMENT_LEVEL_RANK: Record<JudgeLevel, number> = JUDGE_LEVEL_RANK;

/**
 * Đổi kết quả FitEngine của một yêu cầu sang cùng thang với người chấm. FITJ-3: yêu cầu có phán quyết thì lấy mức của
 * người phán; DU mà trạng thái không phải MET là kỹ năng chỉ có ở mục Kỹ năng (m bị chặn 0,49), đúng nghĩa MOT_PHAN của
 * phiếu chấm ("chỉ liệt kê ở mục Kỹ năng").
 */
export function engineRequirementLevel(item: {
  status: RequirementStatus;
  matchVia: MatchVia;
  judgeLevel?: JudgeLevel | null;
}): RequirementLevel {
  if (item.status === 'UNVERIFIABLE') return 'KHONG_XET';
  if (item.judgeLevel) return item.judgeLevel === 'DU' && item.status !== 'MET' ? 'MOT_PHAN' : item.judgeLevel;
  if (item.status === 'MET') return 'DU';
  if (item.status === 'MISSING') return 'KHONG_CO';
  // PARTIAL / WEAK_EVIDENCE: chỉ khớp qua kỹ năng "liên quan" (RELATED) là chuyển đổi, còn lại là có kỹ năng nhưng chưa đủ.
  return item.matchVia === 'RELATED' ? 'CHUYEN_DOI' : 'MOT_PHAN';
}

export interface RequirementRating {
  pairId: string;
  requirementId: string;
  rater: string;
  level: RequirementLevel;
}

/** Tách một dòng CSV có ô trong ngoặc kép ("a, b" và "" thoát dấu ngoặc). */
export function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      cells.push(cell);
      cell = '';
    } else cell += ch;
  }
  cells.push(cell);
  return cells;
}

/**
 * Đọc CSV nhãn theo yêu cầu `pairId,requirementId,rater,level,requirement,note` (dòng đầu là tiêu đề). Bỏ dòng thiếu
 * người chấm hoặc mức không thuộc thang; mức viết hoa / thường đều nhận.
 */
export function parseRequirementRatings(csv: string): RequirementRating[] {
  return csv
    .split(/\r?\n/)
    .slice(1)
    .map(splitCsvLine)
    .map((cols) => ({
      pairId: (cols[0] ?? '').trim(),
      requirementId: (cols[1] ?? '').trim(),
      rater: (cols[2] ?? '').trim(),
      level: (cols[3] ?? '').trim().toUpperCase() as RequirementLevel,
    }))
    .filter((r) => r.pairId && r.requirementId && r.rater && REQUIREMENT_LEVELS.includes(r.level));
}

export interface RequirementAgreement {
  /** Số cặp (yêu cầu) đem so, đã bỏ những yêu cầu một bên ghi KHONG_XET. */
  n: number;
  /** Số yêu cầu bị bỏ vì một bên ghi KHONG_XET. */
  skipped: number;
  /** Tỉ lệ cùng mức. */
  exact: number;
  /** Tỉ lệ lệch tối đa một bậc. */
  withinOne: number;
  /** Kappa có trọng số bậc hai (1 = trùng hoàn toàn, 0 = như đoán ngẫu nhiên); null khi không tính được. */
  kappa: number | null;
}

/** Độ đồng ý giữa hai nguồn nhãn trên cùng các yêu cầu (vd engine với người chấm, hoặc hai người chấm). */
export function requirementAgreement(pairs: { a: RequirementLevel; b: RequirementLevel }[]): RequirementAgreement {
  const usable = pairs.filter((p) => p.a !== 'KHONG_XET' && p.b !== 'KHONG_XET');
  const skipped = pairs.length - usable.length;
  if (usable.length === 0) return { n: 0, skipped, exact: 0, withinOne: 0, kappa: null };
  const rank = (level: RequirementLevel) => REQUIREMENT_LEVEL_RANK[level as Exclude<RequirementLevel, 'KHONG_XET'>];
  const xs = usable.map((p) => rank(p.a));
  const ys = usable.map((p) => rank(p.b));
  const n = usable.length;
  const k = 4;
  const exact = xs.filter((x, i) => x === ys[i]).length / n;
  const withinOne = xs.filter((x, i) => Math.abs(x - ys[i]) <= 1).length / n;
  // Kappa có trọng số bậc hai: 1 − Σ w·O / Σ w·E, w = (i − j)² / (k − 1)².
  const weight = (i: number, j: number) => (i - j) ** 2 / (k - 1) ** 2;
  const px = Array.from({ length: k }, (_, c) => xs.filter((x) => x === c).length / n);
  const py = Array.from({ length: k }, (_, c) => ys.filter((y) => y === c).length / n);
  let observed = 0;
  for (let i = 0; i < n; i++) observed += weight(xs[i], ys[i]) / n;
  let expected = 0;
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) expected += weight(i, j) * px[i] * py[j];
  return { n, skipped, exact, withinOne, kappa: expected === 0 ? null : 1 - observed / expected };
}
