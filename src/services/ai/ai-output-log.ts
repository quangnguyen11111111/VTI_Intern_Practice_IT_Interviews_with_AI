// Tác dụng: Ghi log an toàn khi output AI bị từ chối hoặc khi gọi AI lỗi: chỉ mã lý do, đường dẫn
//   trường lỗi trong schema và độ dài; KHÔNG BAO GIỜ in nội dung output/prompt/câu trả lời.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: output-validation.ts (parseOrContractError), prompt-security.ts (parseProviderJson,
 *   validateGeneration, validateEvaluation), question-draft-prompt.ts (validateQuestionDraft).
 * → Gọi tới: infrastructure/logging/logger.ts (logger chỉ nhận mã sự kiện cố định + trường kiểu số/mã).
 * Vì sao: output AI chấm điểm chứa nhận xét về câu trả lời, output trích xuất chứa nội dung CV/JD.
 *   Trước đây các chỗ này dùng console.error(JSON.stringify(value)) nên in nguyên văn ra log
 *   (vấn đề H4 trong báo cáo đánh giá 25/11/2026).
 */
import { z } from 'zod';
import { logger } from '../../infrastructure/logging/logger';

// Đường dẫn trường lỗi đầu tiên, vd "evaluations.0.score". Chỉ là tên trường/chỉ số, không có giá trị.
export function firstSchemaPath(error: z.ZodError): string {
  return error.issues[0]?.path.map(String).join('.').slice(0, 120) || 'root';
}

// F-20.4: output co loi cu phap JSON nho da duoc sua tai cho; ghi ma de do tan suat, khong ghi noi dung.
export function logRepairedOutput(reasonCode: string, length: number): void {
  logger.warn('ai.output_repaired', { reasonCode, textLength: length });
}

export function logRejectedOutput(
  reasonCode: string,
  detail: { error?: z.ZodError; length?: number } = {}
): void {
  logger.error('ai.output_rejected', {
    reasonCode,
    schemaPath: detail.error ? firstSchemaPath(detail.error) : undefined,
    textLength: detail.length,
  });
}
