// Tác dụng: Tính "điểm sơ bộ" 0 token khi AI chấm điểm thất bại hết lượt thử (C1): độ phủ ý chính
//   từng câu (AnswerAssessor) → điểm 0–10 → điểm tổng bằng cùng công thức với điểm chính thức.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: InterviewOperationProcessor.handleProviderFailure (nhánh SUBMIT_ANSWERS hết lượt thử).
 * → Gọi tới: conversation/AnswerAssessor.assessAnswer (độ phủ ý chính, 0 token),
 *   domain/interview/scoring.ts computeOverallScore (trọng số theo giai đoạn, giống điểm chính thức).
 * Công thức: điểmCâu = min(6, round(coverage × 10, 1 chữ số)); câu bỏ trống / không có trong bản nộp = 0.
 *   Trần 6/10 (F-01): độ phủ chỉ đo "có nhắc tới ý chính", không đo nói đúng hay sai.
 * Đây KHÔNG phải điểm chính thức: không có nhận xét, không vào analytics, giao diện ghi rõ "sơ bộ";
 *   chấm lại bằng AI thành công thì bị xoá (commitEvaluation).
 */
import { assessAnswer } from '../conversation/AnswerAssessor';
import { computeOverallScore } from '../../domain/interview/scoring';
import { ProvisionalEvaluation } from '../../domain/interview/types';

export interface ProvisionalQuestionInput {
  id: string;
  phase?: string | null;
  kind?: string | null;
  // H1: noi dung + loai cau hoi de AnswerAssessor loai tu cua cau hoi va chi thuong chi tiet ca nhan o cau ve ban than.
  content?: { en?: string | null; vi?: string | null } | null;
  type?: string | null;
  expectedKeyPoints?: { label: { en: string; vi: string }; weight: number; aliases?: string[]; misconceptions?: string[] }[];
}

export interface ProvisionalAnswerInput {
  questionId: string;
  state: 'ANSWERED' | 'SKIPPED' | 'UNANSWERED' | string;
  candidateAnswer?: string | null;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

// F-01 (26/11/2026): do phu 0 token chi biet cau tra loi CO NHAC toi y chinh, khong biet noi DUNG hay sai
//   ("State do cha truyen xuong" van trung y). Vi vay diem so bo moi cau khong vuot qua 6/10: khong bao gio
//   bao "gioi" khi chua kiem duoc tinh dung. Giao dien ghi ro tran nay.
export const PROVISIONAL_SCORE_CAP = 6;

export function buildProvisionalEvaluation(
  questions: ProvisionalQuestionInput[],
  answers: ProvisionalAnswerInput[],
  now: Date = new Date()
): ProvisionalEvaluation {
  const answerById = new Map(answers.map((answer) => [answer.questionId, answer]));
  const items = questions.map((question) => {
    const answer = answerById.get(question.id);
    const text = answer?.state === 'ANSWERED' ? answer.candidateAnswer ?? '' : '';
    const assessment = assessAnswer({
      answer: text,
      skipped: !text.trim(),
      expectedKeyPoints: (question.expectedKeyPoints ?? []).map((kp) => ({
        label: kp.label,
        weight: kp.weight,
        aliases: kp.aliases ?? [],
        misconceptions: kp.misconceptions ?? [],
      })),
      questionText: [question.content?.en, question.content?.vi],
      phase: question.phase ?? null,
      questionType: question.type ?? null,
    });
    return {
      questionId: question.id,
      score: assessment.empty ? 0 : Math.min(PROVISIONAL_SCORE_CAP, round1(assessment.coverage * 10)),
      quality: assessment.quality,
      missingKeyPoints: assessment.missingKeyPoints.length,
    };
  });
  const overallScore = computeOverallScore(
    items.map((item, index) => ({ score: item.score, phase: questions[index].phase, kind: questions[index].kind }))
  );
  return { overallScore, items, computedAt: now };
}
