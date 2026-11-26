// Tác dụng: "Luyện chủ đề này" (4.4, Phase 4): từ một phiên đã chấm xong, tìm các kỹ năng làm kém (điểm trung bình
//   các câu trong kho gắn kỹ năng đó < WEAK_TOPIC_SCORE), đếm số câu còn trong kho, gợi ý chủ đề gần khi không đủ câu.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: interview.controller.ts getPracticeTopics (GET /interviews/:id/practice-topics).
 * 1. Phiên phải của người dùng và COMPLETED (chưa chấm xong → 409 PRACTICE_TOPICS_NOT_READY).
 * 2. Các câu có điểm, lấy từ kho (`bankItemId`), không phải câu kết → kỹ năng của câu trong kho (`skillIds`).
 * 3. Gom điểm theo kỹ năng → trung bình; < WEAK_TOPIC_SCORE là chủ đề yếu; xếp yếu nhất trước, tối đa MAX_TOPICS.
 * 4. Mỗi chủ đề: số câu dùng được trong kho (countFocusQuestions). Đủ MIN_FOCUS_TOPIC_QUESTIONS → luyện được;
 *    không đủ → gợi ý chủ đề gần trong taxonomy (cha, anh em cùng cha, liên quan) có đủ câu.
 * 5. Trả kèm cấu hình phiên cũ (role / level / công nghệ / ngôn ngữ / thời gian) để client tạo phiên mới với focusSkillIds.
 * 0 token, không ghi gì vào DB.
 */
import mongoose from 'mongoose';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import QuestionBankItem from '../../models/question-bank-item.model';
import SkillNode from '../../models/skill-node.model';
import { AppError } from '../../utils/AppError';
import { LocalizedContent } from '../../domain/interview/types';
import { MIN_FOCUS_TOPIC_QUESTIONS, WEAK_TOPIC_SCORE } from '../../domain/interview/constants';
import { countFocusQuestions } from '../selection/focus-topic';

export const MAX_TOPICS = 3;
const MAX_ALTERNATIVES = 2;

export interface PracticeTopicAlternative {
  skillId: string;
  name: LocalizedContent;
  availableQuestions: number;
}

export interface PracticeTopic {
  skillId: string;
  name: LocalizedContent;
  averageScore: number;
  questionCount: number;
  availableQuestions: number;
  practiceable: boolean;
  alternatives: PracticeTopicAlternative[];
}

export interface PracticeTopicsResult {
  topics: PracticeTopic[];
  // Cau hinh de tao phien luyen chu de (luong thu cong, POST /interviews kem focusSkillIds).
  setup: {
    jobPosition?: string;
    level?: string;
    techStacks: string[];
    language?: 'VI' | 'EN';
    secondsPerQuestion?: number;
  };
}

const round1 = (value: number) => Math.round(value * 10) / 10;

export async function computePracticeTopics(sessionId: string, userId: string): Promise<PracticeTopicsResult> {
  if (!mongoose.isObjectIdOrHexString(sessionId)) throw new AppError('Định danh không hợp lệ', 400, 'VALIDATION_ERROR');
  const session = await InterviewSessionModel.findById(sessionId).select('userId status setupData').lean();
  if (!session) throw new AppError('Interview session not found', 404, 'INTERVIEW_NOT_FOUND');
  if (String(session.userId ?? '') !== userId) {
    throw new AppError('Bạn không có quyền truy cập phiên phỏng vấn này', 403, 'AUTH_FORBIDDEN');
  }
  if (session.status !== 'COMPLETED') {
    throw new AppError('Phiên chưa chấm xong nên chưa có chủ đề để luyện', 409, 'PRACTICE_TOPICS_NOT_READY');
  }

  const setup = {
    jobPosition: session.setupData?.jobPosition,
    level: session.setupData?.level,
    techStacks: session.setupData?.techStacks ?? [],
    language: session.setupData?.language,
    secondsPerQuestion: session.setupData?.secondsPerQuestion,
  };

  // Buoc 2: cau co diem, lay tu kho, khong phai cau ket.
  const questionFilter: Record<string, unknown> = {
    sessionId,
    bankItemId: { $ne: null },
    score: { $type: 'number' },
    kind: { $ne: 'CLOSING' },
  };
  const questions = await InterviewQuestionModel.find(questionFilter)
    .select('bankItemId score')
    .lean();
  if (questions.length === 0) return { topics: [], setup };

  const bankItems = await QuestionBankItem.find({ _id: { $in: questions.map((q) => q.bankItemId) } })
    .select('skillIds')
    .lean();
  const skillsByItem = new Map(bankItems.map((item) => [item._id.toString(), (item.skillIds ?? []).map(String)]));

  // Buoc 3: gom diem theo ky nang.
  const bySkill = new Map<string, number[]>();
  for (const question of questions) {
    for (const skillId of skillsByItem.get(String(question.bankItemId)) ?? []) {
      bySkill.set(skillId, [...(bySkill.get(skillId) ?? []), question.score as number]);
    }
  }
  const weak = [...bySkill.entries()]
    .map(([skillId, scores]) => ({ skillId, averageScore: round1(scores.reduce((a, b) => a + b, 0) / scores.length), questionCount: scores.length }))
    .filter((entry) => entry.averageScore < WEAK_TOPIC_SCORE)
    .sort((a, b) => a.averageScore - b.averageScore || b.questionCount - a.questionCount)
    .slice(0, MAX_TOPICS);
  if (weak.length === 0) return { topics: [], setup };

  const nodes = await SkillNode.find({ _id: { $in: weak.map((w) => w.skillId) } })
    .select('name parentId relatedIds')
    .lean();
  const nodeById = new Map(nodes.map((node) => [node._id.toString(), node]));

  // Buoc 4: so cau con trong kho + goi y chu de gan khi khong du.
  const topics: PracticeTopic[] = [];
  for (const entry of weak) {
    const node = nodeById.get(entry.skillId);
    if (!node) continue;
    const availableQuestions = await countFocusQuestions([entry.skillId]);
    const practiceable = availableQuestions >= MIN_FOCUS_TOPIC_QUESTIONS;
    topics.push({
      ...entry,
      name: node.name,
      availableQuestions,
      practiceable,
      alternatives: practiceable ? [] : await nearbyTopics(node),
    });
  }
  return { topics, setup };
}

// Chu de gan trong taxonomy (cha, anh em cung cha, lien quan) dang ACTIVE va co du cau trong kho.
async function nearbyTopics(node: {
  _id: mongoose.Types.ObjectId;
  parentId?: mongoose.Types.ObjectId | null;
  relatedIds?: mongoose.Types.ObjectId[];
}): Promise<PracticeTopicAlternative[]> {
  const or: Record<string, unknown>[] = [];
  if (node.parentId) or.push({ _id: node.parentId }, { parentId: node.parentId });
  if (node.relatedIds?.length) or.push({ _id: { $in: node.relatedIds } });
  or.push({ parentId: node._id });
  const candidates = await SkillNode.find({ status: 'ACTIVE', _id: { $ne: node._id }, $or: or })
    .select('name')
    .limit(20)
    .lean();
  const out: PracticeTopicAlternative[] = [];
  for (const candidate of candidates) {
    const availableQuestions = await countFocusQuestions([candidate._id.toString()]);
    if (availableQuestions >= MIN_FOCUS_TOPIC_QUESTIONS) {
      out.push({ skillId: candidate._id.toString(), name: candidate.name, availableQuestions });
    }
  }
  return out.sort((a, b) => b.availableQuestions - a.availableQuestions).slice(0, MAX_ALTERNATIVES);
}
