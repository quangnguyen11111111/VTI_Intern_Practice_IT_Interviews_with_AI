// Tác dụng: Danh sách 5 tiêu chí chấm điểm (tên tiếng Anh do server trả, cố định) và `dimensionLabel(name, lang)` dịch
//   tên tiêu chí theo ngôn ngữ (F-13); dùng chung cho biểu đồ radar trang kết quả và trang thống kê.
import type { Lang } from '../../i18n/languageStore';
import { translate, type MessageKey } from '../../i18n/translate';

export const DIMENSIONS = [
  'Technical Depth',
  'Problem Solving',
  'System Design & Best Practices',
  'Communication',
  'Practical Experience',
] as const;

const DIMENSION_KEY: Record<string, MessageKey> = {
  overall: 'dimension.overall',
  'Technical Depth': 'dimension.technicalDepth',
  'Problem Solving': 'dimension.problemSolving',
  'System Design & Best Practices': 'dimension.systemDesign',
  Communication: 'dimension.communication',
  'Practical Experience': 'dimension.practicalExperience',
};

/** Tên tiêu chí lạ (server thêm tiêu chí mới) thì giữ nguyên tên gốc. */
export const dimensionLabel = (name: string, lang: Lang): string => {
  const key = DIMENSION_KEY[name];
  return key ? translate(lang, key) : name;
};
