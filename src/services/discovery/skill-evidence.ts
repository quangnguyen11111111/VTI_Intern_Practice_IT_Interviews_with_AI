// Tác dụng: Quy tắc thuần (0 token) biến kết quả DemonstratedSkillDetector + chất lượng câu trả lời
//   thành tín hiệu kỹ năng CONFIRMED / INFLATED / HIDDEN của một lượt, và gộp vào tín hiệu cả phiên (F-03).
/*
 * ĐỌC THEO LUỒNG (F-03, 26/11/2026)
 * ConversationService.planNext → detector.detect (ai nhắc tên kỹ năng nào, độ sâu) → assessAnswer (chất lượng)
 * → turnSkillEvidence (file này) → mergeSkillEvidence vào state.skillSignals.
 *
 * Ý nghĩa:
 * - CONFIRMED: câu trả lời đạt (OK/STRONG) VÀ có nhắc kỹ năng, kỹ năng có trong CV (hoặc phiên không có CV).
 * - INFLATED: câu hỏi về kỹ năng đó mà câu trả lời WEAK / bỏ qua, hoặc có phát biểu sai (phần 2, 30/11). onCv = true nghĩa là "CV ghi mà chưa thể hiện".
 * - HIDDEN: câu trả lời đạt, có nhắc kỹ năng, nhưng CV KHÔNG ghi kỹ năng đó (chỉ có khi phiên có CV).
 * Chỉ nhắc tên trong câu trả lời yếu không còn được tính là CONFIRMED (lỗi cũ: P4 "em thành thạo X, Y" → 7/7 CONFIRMED).
 */
import type { ConversationSkillSignal } from '../../domain/interview/conversation';
import type { AnswerQuality } from '../conversation/interviewer-lines';
import { USAGE_DEPTH_WEIGHT, type DemonstratedSkillSignal } from './DemonstratedSkillDetector';

export interface TurnSkillEvidenceInput {
  // Kết quả detector: chỉ dùng số lần nhắc + độ sâu, phân loại làm lại ở đây.
  detected: DemonstratedSkillSignal[];
  // Kỹ năng gắn với câu hỏi vừa trả lời.
  questionSkillIds: string[];
  // Kỹ năng trong CV chụp lúc tạo phiên; null = phiên không có CV (luồng MANUAL / phiên cũ).
  cvSkillIds: string[] | null;
  quality: AnswerQuality;
  // F-03 phần 2 (30/11/2026): số ý chính có dấu hiệu NÓI SAI (AnswerAssessor.misconceptionKeyPoints, F-01 phần 2).
  // > 0 thì lượt này không phải bằng chứng đã thể hiện kỹ năng, dù độ phủ vẫn ở mức OK.
  misconceptionCount?: number;
}

function isAnswerAcceptable(quality: AnswerQuality, misconceptionCount: number): boolean {
  return (quality === 'OK' || quality === 'STRONG') && misconceptionCount === 0;
}

export function turnSkillEvidence(input: TurnSkillEvidenceInput): ConversationSkillSignal[] {
  const questionSkills = new Set(input.questionSkillIds);
  const cvSkills = input.cvSkillIds ? new Set(input.cvSkillIds) : null;
  const onCvOf = (skillId: string): boolean | null => (cvSkills ? cvSkills.has(skillId) : null);
  const out: ConversationSkillSignal[] = [];

  if (!isAnswerAcceptable(input.quality, input.misconceptionCount ?? 0)) {
    // Câu trả lời yếu hoặc có phát biểu sai: kỹ năng của câu hỏi "chưa thể hiện được", kể cả khi ứng viên có nhắc tên.
    for (const skillId of questionSkills) out.push({ skillId, disposition: 'INFLATED', signal: 0, onCv: onCvOf(skillId) });
    return out;
  }

  for (const hit of input.detected) {
    if (hit.mentionCount <= 0) continue;
    // Kỹ năng ngoài câu hỏi chỉ ghi khi câu có mô tả cách dùng (độ sâu >= USAGE). Giảm khớp nhầm kiểu
    // "go to the office" → GOLANG (gốc ở SkillNormalizer, xem F-02) và câu chỉ liệt kê tên.
    if (!questionSkills.has(hit.skillId) && hit.depthWeight < USAGE_DEPTH_WEIGHT) continue;
    const onCv = onCvOf(hit.skillId);
    out.push({
      skillId: hit.skillId,
      disposition: onCv === false ? 'HIDDEN' : 'CONFIRMED',
      signal: Math.min(1, hit.signal),
      onCv,
    });
  }
  return out;
}

// Gộp vào tín hiệu cả phiên: bằng chứng tốt (CONFIRMED/HIDDEN) thắng INFLATED, vì một câu trả lời đạt
// đã cho thấy ứng viên làm được; INFLATED chỉ còn lại khi KHÔNG câu nào về kỹ năng đó đạt.
export function mergeSkillEvidence(current: ConversationSkillSignal[], incoming: ConversationSkillSignal[]): void {
  for (const signal of incoming) {
    const existing = current.find((s) => s.skillId === signal.skillId);
    if (!existing) {
      current.push({ ...signal });
      continue;
    }
    if (signal.disposition === 'INFLATED') continue;
    existing.disposition = signal.disposition;
    existing.signal = Math.max(existing.signal, signal.signal);
    existing.onCv = signal.onCv;
  }
}
