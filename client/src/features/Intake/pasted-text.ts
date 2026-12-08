// Tác dụng: Ngưỡng tối thiểu cho văn bản JD/CV dán vào (F-11) và hàm đếm ký tự không tính khoảng trắng,
//   khớp với MIN_TEXT_CHARS của backend (services/intake/ParseQualityGuard.ts).
export type DocumentKind = 'CV' | 'JD';

// Phai KHOP voi MIN_TEXT_CHARS o backend src/services/intake/ParseQualityGuard.ts:
// server dem ky tu KHONG tinh khoang trang; duoi nguong thi tra 422 CV_TOO_SHORT / JD_TOO_SHORT.
export const MIN_PASTED_CHARS: Record<DocumentKind, number> = { CV: 200, JD: 80 };

/** Đếm ký tự không tính khoảng trắng, cùng cách đếm với server. */
export function countNonWhitespace(text: string): number {
  return text.replace(/\s/g, '').length;
}
