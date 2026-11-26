// Tác dụng: So điểm chủ đề giữa các lần luyện (4.4, Phase 4): với phiên "Luyện chủ đề này" đã chấm xong, tính điểm TB của
//   từng kỹ năng trọng tâm ở phiên này và ở các phiên đã chấm trước đó của cùng người dùng (tối đa MAX_POINTS lần gần nhất).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: interview.controller.ts getTopicProgress (GET /interviews/:id/topic-progress).
 * 1. Phiên phải của người dùng, COMPLETED và có setupData.focusSkillIds (không có → topics rỗng; chưa chấm → 409).
 * 2. Câu trong kho gắn các kỹ năng đó → các phiên COMPLETED của người dùng tạo không muộn hơn phiên này
 *    (tối đa MAX_SESSIONS_SCANNED phiên gần nhất) → câu có điểm thuộc các câu kho đó.
 * 3. Mỗi kỹ năng: điểm TB theo từng phiên (chỉ phiên có ít nhất 1 câu của kỹ năng), xếp theo thời gian, giữ MAX_POINTS
 *    điểm cuối (luôn gồm phiên hiện tại); delta = điểm phiên này − điểm lần gần nhất trước đó (null nếu là lần đầu).
 * Cùng quy tắc "câu trong kho → kỹ năng" với practice-topics.ts nên số liệu khớp với mục "Luyện chủ đề yếu". 0 token, chỉ đọc.
 */
import mongoose from 'mongoose';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import QuestionBankItem from '../../models/question-bank-item.model';
import SkillNode from '../../models/skill-node.model';
import { AppError } from '../../utils/AppError';
import { LocalizedContent } from '../../domain/interview/types';

export const MAX_POINTS = 5;
const MAX_SESSIONS_SCANNED = 50;

export interface TopicProgressPoint {
  sessionId: string;
  date: Date;
  averageScore: number;
  questionCount: number;
  // Phien nay la phien "Luyen chu de nay" cho chinh ky nang nay.
  focused: boolean;
  current: boolean;
}

export interface TopicProgress {
  skillId: string;
  name: LocalizedContent;
  points: TopicProgressPoint[];
  currentScore: number | null;
  previousScore: number | null;
  delta: number | null;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export async function computeTopicProgress(sessionId: string, userId: string): Promise<{ topics: TopicProgress[] }> {
  if (!mongoose.isObjectIdOrHexString(sessionId)) throw new AppError('Định danh không hợp lệ', 400, 'VALIDATION_ERROR');
  const session = await InterviewSessionModel.findById(sessionId).select('userId status setupData createdAt').lean();
  if (!session) throw new AppError('Interview session not found', 404, 'INTERVIEW_NOT_FOUND');
  if (String(session.userId ?? '') !== userId) {
    throw new AppError('Bạn không có quyền truy cập phiên phỏng vấn này', 403, 'AUTH_FORBIDDEN');
  }
  if (session.status !== 'COMPLETED') {
    throw new AppError('Phiên chưa chấm xong nên chưa so được điểm chủ đề', 409, 'TOPIC_PROGRESS_NOT_READY');
  }
  const focusSkillIds = (session.setupData?.focusSkillIds ?? []).map(String);
  if (focusSkillIds.length === 0) return { topics: [] };

  // Buoc 2: cau kho cua cac ky nang trong tam -> phien da cham cua nguoi dung -> cau co diem.
  const bankItems = await QuestionBankItem.find({ skillIds: { $in: focusSkillIds } }).select('skillIds').lean();
  const skillsByItem = new Map(
    bankItems.map((item) => [item._id.toString(), (item.skillIds ?? []).map(String).filter((id) => focusSkillIds.includes(id))])
  );
  const sessionFilter: Record<string, unknown> = { userId, status: 'COMPLETED', createdAt: { $lte: session.createdAt } };
  const sessions = await InterviewSessionModel.find(sessionFilter)
    .select('createdAt setupData.focusSkillIds')
    .sort({ createdAt: -1 })
    .limit(MAX_SESSIONS_SCANNED)
    .lean();
  const sessionById = new Map(sessions.map((s) => [s._id.toString(), s]));
  const questionFilter: Record<string, unknown> = {
    sessionId: { $in: sessions.map((s) => s._id) },
    bankItemId: { $in: bankItems.map((item) => item._id) },
    score: { $type: 'number' },
    kind: { $ne: 'CLOSING' },
  };
  const questions = await InterviewQuestionModel.find(questionFilter).select('sessionId bankItemId score').lean();

  // Buoc 3: diem theo (ky nang, phien).
  const scores = new Map<string, Map<string, number[]>>();
  for (const question of questions) {
    const sid = String(question.sessionId);
    for (const skillId of skillsByItem.get(String(question.bankItemId)) ?? []) {
      const bySession = scores.get(skillId) ?? new Map<string, number[]>();
      bySession.set(sid, [...(bySession.get(sid) ?? []), question.score as number]);
      scores.set(skillId, bySession);
    }
  }

  const nodes = await SkillNode.find({ _id: { $in: focusSkillIds } }).select('name').lean();
  const nameById = new Map(nodes.map((node) => [node._id.toString(), node.name]));

  const topics: TopicProgress[] = focusSkillIds
    .filter((skillId) => nameById.has(skillId))
    .map((skillId) => {
      const all = [...(scores.get(skillId) ?? new Map()).entries()]
        .map(([sid, values]): TopicProgressPoint => {
          const s = sessionById.get(sid)!;
          return {
            sessionId: sid,
            date: s.createdAt,
            averageScore: round1(values.reduce((a: number, b: number) => a + b, 0) / values.length),
            questionCount: values.length,
            focused: (s.setupData?.focusSkillIds ?? []).map(String).includes(skillId),
            current: sid === sessionId,
          };
        })
        .sort((a, b) => a.date.getTime() - b.date.getTime());
      const points = all.slice(-MAX_POINTS);
      const currentIndex = all.findIndex((p) => p.current);
      const currentScore = currentIndex >= 0 ? all[currentIndex].averageScore : null;
      const previousScore = currentIndex > 0 ? all[currentIndex - 1].averageScore : null;
      return {
        skillId,
        name: nameById.get(skillId)!,
        points,
        currentScore,
        previousScore,
        delta: currentScore !== null && previousScore !== null ? round1(currentScore - previousScore) : null,
      };
    });
  return { topics };
}
