// Tác dụng: Kiểm thử các hàm đo đồng thuận (F-09) bằng số liệu tính tay và số liệu kinh điển: kappa trọng số bậc hai,
//   ICC(2,1) (ví dụ Shrout & Fleiss 1979 = 0,29), Spearman có hạng bằng nhau, MAE, trung vị.
import { describe, expect, it } from 'vitest';
import {
  describeIcc,
  describeKappa,
  icc21,
  meanAbsoluteError,
  median,
  quadraticWeightedKappa,
  spearman,
} from '../../src/scripts/scoring-eval-agreement';

describe('quadraticWeightedKappa', () => {
  it('trùng hoàn toàn = 1, ngược hoàn toàn ở hai đầu thang = −1', () => {
    expect(quadraticWeightedKappa([0, 3, 7, 10], [0, 3, 7, 10])).toBe(1);
    // O: (0,10),(10,0); E: 0.5 o moi goc; sum W*O = 2, sum W*E = 1 -> 1 - 2 = -1.
    expect(quadraticWeightedKappa([0, 10], [10, 0])).toBe(-1);
  });

  it('làm tròn nửa điểm về số nguyên, lệch gần bị phạt nhẹ hơn lệch xa', () => {
    const near = quadraticWeightedKappa([2, 5, 8, 9], [3, 5, 7, 9]);
    const far = quadraticWeightedKappa([2, 5, 8, 9], [8, 5, 2, 9]);
    expect(near).toBeGreaterThan(0.8);
    expect(far).toBeLessThan(near);
    expect(quadraticWeightedKappa([6.5], [7])).toBeNaN(); // mot cau, ca hai cung mot muc -> khong tinh duoc
  });

  it('độ dài lệch hoặc rỗng → NaN', () => {
    expect(quadraticWeightedKappa([], [])).toBeNaN();
    expect(quadraticWeightedKappa([1, 2], [1])).toBeNaN();
  });
});

describe('icc21', () => {
  it('ví dụ Shrout & Fleiss (1979): 6 đối tượng × 4 người chấm, ICC(2,1) ≈ 0,29', () => {
    const data = [
      [9, 2, 5, 8],
      [6, 1, 3, 2],
      [8, 4, 6, 8],
      [7, 1, 2, 6],
      [10, 5, 6, 9],
      [6, 2, 4, 7],
    ];
    expect(icc21(data)).toBeCloseTo(0.29, 2);
  });

  it('người chấm giống hệt nhau = 1; thiếu dữ liệu → NaN', () => {
    expect(icc21([[1, 1], [5, 5], [9, 9]])).toBe(1);
    expect(icc21([[1, 2]])).toBeNaN();
    expect(icc21([[1, 2], [3]])).toBeNaN();
  });
});

describe('spearman, meanAbsoluteError, median', () => {
  it('Spearman: đơn điệu = 1, ngược = −1, có hạng bằng nhau vẫn đúng', () => {
    expect(spearman([1, 2, 3, 4], [10, 20, 30, 40])).toBeCloseTo(1);
    expect(spearman([1, 2, 3, 4], [4, 3, 2, 1])).toBeCloseTo(-1);
    // Hang a: 1, 2.5, 2.5, 4; hang b: 1,2,3,4 -> r = 0.9487
    expect(spearman([1, 2, 2, 3], [1, 2, 3, 4])).toBeCloseTo(0.9487, 3);
    expect(spearman([5, 5, 5], [1, 2, 3])).toBeNaN();
  });

  it('MAE và trung vị', () => {
    expect(meanAbsoluteError([1, 5, 9], [2, 5, 7])).toBe(1);
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNaN();
  });

  it('cách đọc mức độ', () => {
    expect(describeKappa(0.7)).toBe('khá');
    expect(describeKappa(-0.1)).toBe('kém hơn ngẫu nhiên');
    expect(describeIcc(0.8)).toBe('tốt');
    expect(describeIcc(NaN)).toBe('không tính được');
  });
});
