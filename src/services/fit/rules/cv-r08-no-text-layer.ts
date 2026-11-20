// Tác dụng: Luật CV-R08: file CV không có lớp chữ (CV dạng ảnh).
import { CvLintRule } from './types';

/** CV-R08 — the file has no text layer (an image-only CV). */
export const cvR08NoTextLayer: CvLintRule = (cv) => {
  if (cv.hasTextLayer) return [];
  return [
    {
      ruleId: 'CV-R08',
      severity: 'HIGH',
      message: 'File không có text layer (CV ảnh).',
      suggestion: 'CV dạng ảnh không đọc được bởi hệ thống lọc hồ sơ. Hãy xuất bản PDF có text.',
    },
  ];
};
