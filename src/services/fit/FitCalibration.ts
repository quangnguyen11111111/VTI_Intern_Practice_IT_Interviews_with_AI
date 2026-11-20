// Tác dụng: Tính sai số giữa điểm engine và điểm người chấm (dùng bởi script calibration).
// Calibration metrics for FitEngine against human-rated CV–JD pairs (design doc §13.1). Pure.
import { FitBand } from './FitEngine';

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
