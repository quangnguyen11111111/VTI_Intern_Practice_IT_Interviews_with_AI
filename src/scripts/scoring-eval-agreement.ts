// Tác dụng: Hàm thuần đo mức đồng thuận giữa các người chấm và giữa AI với người (F-09): kappa Cohen có trọng số
//   bậc hai, ICC(2,1), tương quan hạng Spearman, sai số tuyệt đối trung bình (MAE), trung vị; kèm cách đọc mức độ.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: scripts/scoring-eval.ts (mục "So với nhãn người" trong docs/metrics/scoring-eval.md).
 * Vì sao cần: "AI chấm đúng không" chỉ trả lời được khi so với NGƯỜI chấm, và trước đó phải biết chính các người chấm
 *   có đồng ý với nhau không (nếu người với người còn lệch 2 điểm thì AI lệch 1,5 điểm là ngang người).
 * - Kappa có trọng số bậc hai: 2 người chấm, điểm làm tròn về số nguyên 0–10 (11 mức); lệch xa bị phạt nặng hơn lệch gần.
 * - ICC(2,1) (Shrout & Fleiss 1979): ≥ 2 người chấm, mô hình hai chiều ngẫu nhiên, đồng thuận tuyệt đối, một người chấm.
 * Không phụ thuộc thư viện ngoài; có test với số liệu kinh điển (tests/ai/scoring-eval-agreement.unit.test.ts).
 */

export const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / (values.length || 1);

export function median(values: number[]): number {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function meanAbsoluteError(a: number[], b: number[]): number {
  if (a.length !== b.length || !a.length) return NaN;
  return mean(a.map((value, i) => Math.abs(value - b[i])));
}

// Hang trung binh khi bang nhau (1-based).
function ranks(values: number[]): number[] {
  const order = values.map((value, index) => ({ value, index })).sort((x, y) => x.value - y.value);
  const result = new Array<number>(values.length);
  for (let i = 0; i < order.length; ) {
    let j = i;
    while (j + 1 < order.length && order[j + 1].value === order[i].value) j += 1;
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k += 1) result[order[k].index] = rank;
    i = j + 1;
  }
  return result;
}

function pearson(a: number[], b: number[]): number {
  const ma = mean(a);
  const mb = mean(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i += 1) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : NaN;
}

// Spearman = Pearson tren hang (xu ly dung truong hop bang nhau). NaN neu mot ben khong doi gia tri.
export function spearman(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length < 2) return NaN;
  return pearson(ranks(a), ranks(b));
}

/**
 * Kappa Cohen trong so bac hai cho 2 nguoi cham tren thang 0..maxScore (diem lam tron ve so nguyen).
 * kappa = 1 - sum(W*O) / sum(W*E), W_ij = (i-j)^2 / maxScore^2. NaN neu ca hai cung cho mot muc duy nhat.
 */
export function quadraticWeightedKappa(a: number[], b: number[], maxScore = 10): number {
  if (a.length !== b.length || !a.length) return NaN;
  const size = maxScore + 1;
  const clamp = (value: number) => Math.min(maxScore, Math.max(0, Math.round(value)));
  const observed = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const histA = new Array<number>(size).fill(0);
  const histB = new Array<number>(size).fill(0);
  a.forEach((value, i) => {
    const x = clamp(value);
    const y = clamp(b[i]);
    observed[x][y] += 1;
    histA[x] += 1;
    histB[y] += 1;
  });
  const n = a.length;
  let weightedObserved = 0;
  let weightedExpected = 0;
  for (let i = 0; i < size; i += 1) {
    for (let j = 0; j < size; j += 1) {
      const weight = (i - j) ** 2 / maxScore ** 2;
      weightedObserved += weight * observed[i][j];
      weightedExpected += (weight * histA[i] * histB[j]) / n;
    }
  }
  return weightedExpected ? 1 - weightedObserved / weightedExpected : NaN;
}

/**
 * ICC(2,1): hang = cau tra loi (n), cot = nguoi cham (k), moi o la diem. Can n >= 2, k >= 2, khong o trong.
 * ICC = (MSR - MSE) / (MSR + (k-1) MSE + k (MSC - MSE) / n).
 */
export function icc21(matrix: number[][]): number {
  const n = matrix.length;
  const k = matrix[0]?.length ?? 0;
  if (n < 2 || k < 2 || matrix.some((row) => row.length !== k)) return NaN;
  const grand = mean(matrix.flat());
  const rowMeans = matrix.map((row) => mean(row));
  const colMeans = Array.from({ length: k }, (_, j) => mean(matrix.map((row) => row[j])));
  const msr = (k * rowMeans.reduce((sum, m) => sum + (m - grand) ** 2, 0)) / (n - 1);
  const msc = (n * colMeans.reduce((sum, m) => sum + (m - grand) ** 2, 0)) / (k - 1);
  let sse = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < k; j += 1) sse += (matrix[i][j] - rowMeans[i] - colMeans[j] + grand) ** 2;
  }
  const mse = sse / ((n - 1) * (k - 1));
  const denominator = msr + (k - 1) * mse + (k * (msc - mse)) / n;
  return denominator ? (msr - mse) / denominator : NaN;
}

// Cach doc: kappa theo Landis & Koch (1977), ICC theo Koo & Li (2016).
export function describeKappa(value: number): string {
  if (!Number.isFinite(value)) return 'không tính được';
  if (value < 0) return 'kém hơn ngẫu nhiên';
  if (value <= 0.2) return 'rất thấp';
  if (value <= 0.4) return 'thấp';
  if (value <= 0.6) return 'trung bình';
  if (value <= 0.8) return 'khá';
  return 'rất tốt';
}

export function describeIcc(value: number): string {
  if (!Number.isFinite(value)) return 'không tính được';
  if (value < 0.5) return 'kém';
  if (value < 0.75) return 'trung bình';
  if (value < 0.9) return 'tốt';
  return 'rất tốt';
}
