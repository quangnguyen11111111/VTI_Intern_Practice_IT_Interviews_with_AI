// Tác dụng: "Luyện chủ đề này" (4.4, Phase 4): lấy câu hỏi trong kho thuộc kỹ năng được chọn (`setupData.focusSkillIds`),
//   không đủ câu thì nới về bộ lọc thường (role / level / công nghệ) để phiên vẫn đủ 5 chủ đề.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: QuestionSelectionService.selectForSession (luồng thủ công, lúc sinh kế hoạch / bộ câu)
 *   và AdaptiveQuestionPicker.pick (phiên hội thoại, chọn câu cho từng lượt).
 * Quy tắc: câu thuộc kỹ năng trọng tâm (bất kỳ role / level: câu đã gắn kỹ năng thì đúng chủ đề) đứng TRƯỚC;
 *   đủ `needed` câu dùng được thì chỉ dùng chúng, thiếu thì nối thêm câu của bộ lọc thường (bỏ trùng).
 *   Câu DISCOVERY / MCQ không tính là "dùng được" (không dùng cho lượt hỏi chính).
 * Không có focusSkillIds → trả nguyên bộ lọc thường (hành vi cũ, không đổi).
 */
import { IQuestionBankItem } from '../../models/question-bank-item.model';
import QuestionBankItem from '../../models/question-bank-item.model';
import { IPublishedCandidateFilter, IQuestionBankItemRepository } from '../../repositories/interfaces/IQuestionBankItemRepository';
import { MIN_FOCUS_TOPIC_QUESTIONS } from '../../domain/interview/constants';

const NON_MAIN_TYPES = new Set(['DISCOVERY', 'MCQ']);
const usable = (item: IQuestionBankItem) => !NON_MAIN_TYPES.has(item.type);

export async function loadFocusAwareCandidates(
  bankRepository: IQuestionBankItemRepository,
  baseFilter: IPublishedCandidateFilter,
  focusSkillIds: string[] | undefined,
  needed: number,
  exclude: ReadonlySet<string> = new Set()
): Promise<IQuestionBankItem[]> {
  if (!focusSkillIds || focusSkillIds.length === 0) return bankRepository.findPublishedCandidates(baseFilter);
  const focused = (await bankRepository.findPublishedCandidates({ skillIds: focusSkillIds })).filter(
    (item) => !exclude.has(item._id.toString())
  );
  if (focused.filter(usable).length >= needed) return focused;
  const seen = new Set(focused.map((item) => item._id.toString()));
  const base = (await bankRepository.findPublishedCandidates(baseFilter)).filter((item) => !seen.has(item._id.toString()));
  return [...focused, ...base];
}

// So cau PUBLISHED dung duoc cho luot hoi chinh thuoc cac ky nang nay (de kiem tra truoc khi tao phien luyen chu de).
export async function countFocusQuestions(skillIds: string[]): Promise<number> {
  if (skillIds.length === 0) return 0;
  const filter: Record<string, unknown> = {
    status: 'PUBLISHED',
    skillIds: { $in: skillIds },
    type: { $nin: [...NON_MAIN_TYPES] },
  };
  return QuestionBankItem.countDocuments(filter);
}

export const hasEnoughFocusQuestions = async (skillIds: string[]) =>
  (await countFocusQuestions(skillIds)) >= MIN_FOCUS_TOPIC_QUESTIONS;
