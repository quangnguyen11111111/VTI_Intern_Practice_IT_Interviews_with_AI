// Tác dụng: Kiểm thử `dimensionLabel` (F-13): dịch tên 5 tiêu chí chấm điểm theo ngôn ngữ, tên lạ giữ nguyên.
import { describe, expect, it } from 'vitest';
import { DIMENSIONS, dimensionLabel } from './dimensions';

describe('dimensionLabel', () => {
  it('dịch đủ 5 tiêu chí và "overall" theo vi / en', () => {
    expect(dimensionLabel('Technical Depth', 'vi')).toBe('Chuyên môn');
    expect(dimensionLabel('Technical Depth', 'en')).toBe('Technical depth');
    expect(dimensionLabel('overall', 'vi')).toBe('Tổng thể');
    for (const name of DIMENSIONS) {
      expect(dimensionLabel(name, 'vi')).not.toBe(name);
    }
  });

  it('tiêu chí server mới thêm (chưa có trong bảng) thì giữ tên gốc', () => {
    expect(dimensionLabel('Leadership', 'vi')).toBe('Leadership');
  });
});
