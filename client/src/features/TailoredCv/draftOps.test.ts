// Tác dụng: Kiểm thử các thao tác sửa bản nháp CV theo JD.
import { describe, expect, it } from 'vitest';
import { buildAddedMatcher } from './draftOps';

describe('buildAddedMatcher', () => {
  it('khop dung cau da them', () => {
    const isAdded = buildAddedMatcher(['Xây dựng REST API bằng Node.js']);
    expect(isAdded('  Xây dựng REST API bằng Node.js ')).toBe(true);
    expect(isAdded('Viết unit test')).toBe(false);
    expect(isAdded('')).toBe(false);
  });

  it('van khop sau khi nguoi dung dien vao cho [placeholder]', () => {
    const isAdded = buildAddedMatcher(['Giảm [X]% thời gian phản hồi API (v1.2)']);
    expect(isAdded('Giảm [X]% thời gian phản hồi API (v1.2)')).toBe(true);
    expect(isAdded('Giảm 30% thời gian phản hồi API (v1.2)')).toBe(true);
    expect(isAdded('Giảm thời gian phản hồi API')).toBe(false);
  });

  it('khong co cau nao thi khong to mau', () => {
    expect(buildAddedMatcher([])('bất kỳ')).toBe(false);
  });
});
