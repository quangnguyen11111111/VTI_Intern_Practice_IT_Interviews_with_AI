// Tác dụng: Lộ trình học sau buổi phỏng vấn, 0 token (P5-2 + P5-3, 15/12/2026): hợp nhất 2 nguồn lỗ hổng: kỹ năng
//   làm kém trong buổi (điểm từng câu + ý chính còn thiếu / nói sai) và kế hoạch học của báo cáo Fit (JD cần, CV thiếu).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.10)
 * ← Được gọi từ: InterviewOperationProcessor (nhánh SUBMIT_ANSWERS, sau khi AI chấm xong, trước khi lưu).
 * → Gọi tới: conversation/AnswerAssessor.keyPointReport (ý chính đã nêu, cùng quy tắc trang kết quả).
 * Quy tắc (buildLearningPath, hàm thuần):
 *   1. Nguồn PHỎNG VẤN: gom điểm các câu đã chấm (trừ câu kết) theo kỹ năng của câu. Trung bình < 4 → High,
 *      < WEAK_TOPIC_SCORE (6) → Medium; từ 6 trở lên không vào lộ trình. Gợi ý liệt kê ý chính còn thiếu / nói sai
 *      của các câu thuộc kỹ năng đó (tối đa 3).
 *   2. Nguồn FIT (chỉ phiên JD+CV): FitAssessment.learningPlan (kỹ năng JD cần mà CV thiếu, ưu tiên do Fit tính).
 *      Kỹ năng đã có trong nguồn 1 thì bỏ (bằng chứng phỏng vấn mới hơn); kỹ năng đã được hỏi và làm tốt (≥ 6)
 *      cũng bỏ: buổi phỏng vấn cho thấy ứng viên biết dù CV chưa ghi.
 *   3. Xếp High → Medium → Low, nguồn phỏng vấn trước, điểm thấp trước; tối đa MAX_LEARNING_PATH_ITEMS mục.
 * Lời gợi ý là câu mẫu song ngữ trong code nên không tốn token và không cần AI. Lỗi đọc DB → lộ trình rỗng,
 * không làm hỏng việc chấm (loadLearningPath bắt lỗi).
 */
import mongoose from 'mongoose';
import { LearningPathItem, LocalizedContent } from '../../domain/interview/types';
import { WEAK_TOPIC_SCORE } from '../../domain/interview/constants';
import { keyPointReport } from '../conversation/AnswerAssessor';
import SkillNode from '../../models/skill-node.model';
import QuestionBankItem from '../../models/question-bank-item.model';
import FitAssessment from '../../models/fit-assessment.model';
import { InterviewSessionModel } from '../../models/interview-session.model';
import { logger } from '../../infrastructure/logging/logger';

export const MAX_LEARNING_PATH_ITEMS = 8;
export const HIGH_PRIORITY_SCORE = 4;
const MAX_POINTS_PER_TOPIC = 3;

type Priority = 'High' | 'Medium' | 'Low';
const PRIORITY_RANK: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

export interface LearningPathQuestion {
  skillIds: string[];
  score: number | null | undefined;
  kind?: string | null;
  // Ý chính còn thiếu / nói sai của câu này (đã tính sẵn từ keyPointReport).
  missedKeyPoints: LocalizedContent[];
  wrongKeyPoints: LocalizedContent[];
}

export interface LearningPathInput {
  questions: LearningPathQuestion[];
  fitPlan: Array<{ skillId: string; priority: Priority }>;
  skillNames: Map<string, LocalizedContent>;
}

interface Entry {
  skillId: string;
  priority: Priority;
  source: 'INTERVIEW' | 'FIT';
  averageScore: number | null;
  missed: LocalizedContent[];
  wrong: LocalizedContent[];
}

const round1 = (value: number) => Math.round(value * 10) / 10;

function uniqueLabels(labels: LocalizedContent[]): LocalizedContent[] {
  const seen = new Set<string>();
  return labels.filter((label) => {
    const key = label.en.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function joinLabels(labels: LocalizedContent[], lang: 'en' | 'vi'): string {
  return labels.slice(0, MAX_POINTS_PER_TOPIC).map((label) => label[lang] || label.en).join('; ');
}

function suggestionOf(entry: Entry): LocalizedContent {
  if (entry.source === 'FIT') {
    return {
      vi: 'JD yêu cầu kỹ năng này nhưng CV chưa thể hiện. Học phần cơ bản, làm một bài tập hoặc dự án nhỏ có dùng nó, rồi ghi minh chứng vào CV.',
      en: 'The JD asks for this skill but your CV does not show it yet. Learn the basics, build a small exercise or project with it, then add that evidence to your CV.',
    };
  }
  const score = entry.averageScore ?? 0;
  const parts: LocalizedContent[] = [{
    vi: `Điểm trung bình phần này ${score}/10.`,
    en: `Average score on this topic: ${score}/10.`,
  }];
  if (entry.wrong.length) {
    parts.push({
      vi: `Xem lại vì câu trả lời có dấu hiệu hiểu sai: ${joinLabels(entry.wrong, 'vi')}.`,
      en: `Revisit, as the answer suggests a misunderstanding: ${joinLabels(entry.wrong, 'en')}.`,
    });
  }
  if (entry.missed.length) {
    parts.push({
      vi: `Ôn các ý còn thiếu: ${joinLabels(entry.missed, 'vi')}.`,
      en: `Review the missing points: ${joinLabels(entry.missed, 'en')}.`,
    });
  } else if (!entry.wrong.length) {
    parts.push({
      vi: 'Ôn lại kiến thức nền và tập trả lời kèm ví dụ cụ thể.',
      en: 'Review the fundamentals and practise answering with concrete examples.',
    });
  }
  parts.push({
    vi: 'Có thể luyện riêng chủ đề này bằng nút "Luyện chủ đề này".',
    en: 'You can practise this topic on its own with "Practise this topic".',
  });
  return { vi: parts.map((p) => p.vi).join(' '), en: parts.map((p) => p.en).join(' ') };
}

/** Hàm thuần: dựng lộ trình học từ điểm từng câu + kế hoạch học của Fit. Cùng đầu vào → cùng kết quả. */
export function buildLearningPath(input: LearningPathInput): LearningPathItem[] {
  const bySkill = new Map<string, { scores: number[]; missed: LocalizedContent[]; wrong: LocalizedContent[] }>();
  for (const question of input.questions) {
    if (question.kind === 'CLOSING' || typeof question.score !== 'number') continue;
    for (const skillId of new Set(question.skillIds)) {
      const bucket = bySkill.get(skillId) ?? { scores: [], missed: [], wrong: [] };
      bucket.scores.push(question.score);
      bucket.missed.push(...question.missedKeyPoints);
      bucket.wrong.push(...question.wrongKeyPoints);
      bySkill.set(skillId, bucket);
    }
  }

  const entries: Entry[] = [];
  for (const [skillId, bucket] of bySkill) {
    const averageScore = round1(bucket.scores.reduce((a, b) => a + b, 0) / bucket.scores.length);
    if (averageScore >= WEAK_TOPIC_SCORE) continue;
    entries.push({
      skillId,
      priority: averageScore < HIGH_PRIORITY_SCORE ? 'High' : 'Medium',
      source: 'INTERVIEW',
      averageScore,
      wrong: uniqueLabels(bucket.wrong),
      // Ý đã nằm trong danh sách "nói sai" thì không nhắc lại ở "còn thiếu".
      missed: uniqueLabels(bucket.missed).filter((m) => !bucket.wrong.some((w) => w.en.toLowerCase() === m.en.toLowerCase())),
    });
  }
  const askedSkills = new Set(bySkill.keys());
  for (const item of input.fitPlan) {
    if (askedSkills.has(item.skillId)) continue;
    entries.push({ skillId: item.skillId, priority: item.priority, source: 'FIT', averageScore: null, missed: [], wrong: [] });
  }

  return entries
    .filter((entry) => input.skillNames.has(entry.skillId))
    .sort((a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      (a.source === b.source ? 0 : a.source === 'INTERVIEW' ? -1 : 1) ||
      (a.averageScore ?? 10) - (b.averageScore ?? 10) ||
      a.skillId.localeCompare(b.skillId))
    .slice(0, MAX_LEARNING_PATH_ITEMS)
    .map((entry) => ({
      topic: input.skillNames.get(entry.skillId)!,
      priority: entry.priority,
      suggestion: suggestionOf(entry),
    }));
}

// Câu đã chấm, đủ trường để tính lộ trình (khớp InterviewQuestion đọc trong processor).
export interface GradedQuestionDoc {
  _id: { toString(): string };
  kind?: string | null;
  bankItemId?: { toString(): string } | null;
  skillIds?: Array<{ toString(): string }>;
  content?: { en?: string; vi?: string } | null;
  expectedKeyPoints?: Array<{ label: LocalizedContent; weight: number; aliases?: string[]; misconceptions?: string[] }>;
}

/**
 * Đọc DB rồi gọi buildLearningPath. Kỹ năng của câu: InterviewQuestion.skillIds, câu cũ không có thì lấy từ câu
 * trong kho. Lỗi bất kỳ → [] (lộ trình là phần phụ, không được làm hỏng kết quả chấm).
 */
export async function loadLearningPath(
  sessionId: mongoose.Types.ObjectId | string,
  questions: GradedQuestionDoc[],
  answers: Array<{ questionId: string; candidateAnswer: string }>,
  scores: Map<string, number>,
): Promise<LearningPathItem[]> {
  try {
    const answerById = new Map(answers.map((a) => [a.questionId, a.candidateAnswer]));
    const missingSkills = questions.filter((q) => !(q.skillIds?.length) && q.bankItemId);
    const bankItems = missingSkills.length
      ? await QuestionBankItem.find({ _id: { $in: missingSkills.map((q) => q.bankItemId!.toString()) } }).select('skillIds').lean()
      : [];
    const bankSkills = new Map(bankItems.map((item) => [item._id.toString(), (item.skillIds ?? []).map(String)]));

    const graded: LearningPathQuestion[] = questions.map((q) => {
      const id = q._id.toString();
      const skillIds = q.skillIds?.length ? q.skillIds.map(String) : bankSkills.get(q.bankItemId?.toString() ?? '') ?? [];
      const answer = answerById.get(id) ?? '';
      const report = q.expectedKeyPoints?.length
        ? keyPointReport({
            answer,
            skipped: !answer.trim(),
            expectedKeyPoints: q.expectedKeyPoints.map((kp) => ({ ...kp, aliases: kp.aliases ?? [], misconceptions: kp.misconceptions ?? [] })),
            questionText: [q.content?.en, q.content?.vi],
          })
        : [];
      return {
        skillIds,
        score: scores.get(id),
        kind: q.kind ?? null,
        missedKeyPoints: report.filter((r) => !r.covered && !r.misconception).map((r) => r.label),
        wrongKeyPoints: report.filter((r) => r.misconception).map((r) => r.label),
      };
    });

    const session = await InterviewSessionModel.findById(sessionId).select('setupData.fitAssessmentId').lean();
    const fitAssessmentId = session?.setupData?.fitAssessmentId;
    const fit = fitAssessmentId && mongoose.isValidObjectId(fitAssessmentId)
      ? await FitAssessment.findById(fitAssessmentId).select('learningPlan').lean()
      : null;
    const fitPlan = (fit?.learningPlan ?? []).map((item) => ({ skillId: String(item.skillId), priority: item.priority }));

    const skillIds = new Set<string>([...graded.flatMap((q) => q.skillIds), ...fitPlan.map((f) => f.skillId)]);
    const nodes = skillIds.size
      ? await SkillNode.find({ _id: { $in: [...skillIds].filter((id) => mongoose.isValidObjectId(id)) } }).select('name').lean()
      : [];
    const skillNames = new Map(nodes.map((node) => [node._id.toString(), node.name as LocalizedContent]));
    return buildLearningPath({ questions: graded, fitPlan, skillNames });
  } catch (error) {
    logger.warn('evaluation.learning_path_failed', {
      resourceType: 'interview',
      resourceId: String(sessionId),
      reasonCode: error instanceof Error ? error.name : 'UNKNOWN',
    });
    return [];
  }
}
