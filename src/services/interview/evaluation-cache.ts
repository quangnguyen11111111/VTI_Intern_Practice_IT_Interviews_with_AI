// Tác dụng: Bộ đệm kết quả AI chấm điểm theo mã băm nội dung (SCORE-1, ADR 006): nộp lại đúng bài đó thì ra đúng điểm cũ,
//   không gọi AI. Khoá không có id câu hỏi nên dùng được giữa các phiên của cùng một người.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: InterviewOperationProcessor (SUBMIT_ANSWERS): đọc trước khi gọi AI, ghi sau khi kết quả AI qua
 *   validateEvaluationResult. Chỉ ghi kết quả hợp lệ; lỗi / output sai khuôn không bao giờ vào bộ đệm.
 * Khoá = sha256(phiên bản bộ đệm, PROMPT_VERSION, provider + model + nhiệt độ, ngữ cảnh vị trí, danh sách câu theo thứ tự
 *   [nội dung, giai đoạn, loại, vị trí câu chính (thay id), ý chính, câu trả lời]). Đổi bất kỳ thứ gì trong đó → khoá mới.
 * Lưu: userId, khoá, kết quả AI với câu hỏi đánh số theo thứ tự (questionIndex), hạn 30 ngày (TTL index). Không lưu câu
 *   trả lời thô. Xoá cùng tài khoản (services/auth/account-deletion.ts).
 * Lỗi đọc / ghi bộ đệm không làm hỏng việc chấm: đọc lỗi → gọi AI như thường; ghi lỗi → bỏ qua.
 * Vì sao cần: AI chấm có nhiệt độ > 0 nên cùng bài có thể lệch vài điểm giữa hai lần chấm (C3: SD TB 0,20, lớn nhất
 *   ~1,7); người dùng nộp lại cùng câu trả lời mà ra điểm khác là mất niềm tin vào điểm.
 */
import { createHash } from 'node:crypto';
import { EvaluationCacheModel, EVALUATION_CACHE_TTL_DAYS } from '../../models/evaluation-cache.model';
import { AnswerPayload, EvaluationResult } from '../../domain/interview/types';
import { EvaluationContext, EvaluationQuestion } from '../ai/prompt-security';

// Tang khi doi cach dung khoa / cach luu ket qua.
export const EVALUATION_CACHE_VERSION = 'EVCACHE-v1';

export interface EvaluationCacheKeyInput {
  promptVersion: string;
  // Provider + model + nhiet do: doi model thi diem co the khac -> khong dung lai.
  engine: string;
  questions: EvaluationQuestion[];
  answers: AnswerPayload[];
  context?: EvaluationContext;
}

interface CachedEvaluation extends Omit<EvaluationResult, 'evaluations'> {
  evaluations: Array<{ questionIndex: number; score: number; feedback: EvaluationResult['evaluations'][number]['feedback'] }>;
}

const normalize = (value: string | null | undefined) => (value ?? '').normalize('NFKC').trim();

export function evaluationCacheKey(input: EvaluationCacheKeyInput): string {
  const indexById = new Map(input.questions.map((question, index) => [question.id, index]));
  const answerById = new Map(input.answers.map((answer) => [answer.questionId, answer.candidateAnswer]));
  const payload = {
    v: EVALUATION_CACHE_VERSION,
    prompt: input.promptVersion,
    engine: input.engine,
    context: input.context
      ? {
          position: normalize(input.context.position),
          seniority: normalize(input.context.seniority),
          mustHaveSkills: (input.context.mustHaveSkills ?? []).map(normalize),
        }
      : null,
    questions: input.questions.map((question) => ({
      en: normalize(question.content.en),
      vi: normalize(question.content.vi),
      phase: question.phase ?? null,
      kind: question.kind ?? null,
      contextLabel: question.contextLabel ? [normalize(question.contextLabel.en), normalize(question.contextLabel.vi)] : null,
      parent: question.parentQuestionId ? indexById.get(question.parentQuestionId) ?? -1 : null,
      keyPoints: (question.expectedKeyPoints ?? []).map(normalize),
      answer: normalize(answerById.get(question.id)),
    })),
  };
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export async function readEvaluationCache(
  userId: string,
  cacheKey: string,
  questionIds: string[]
): Promise<EvaluationResult | null> {
  try {
    const entry = await EvaluationCacheModel.findOneAndUpdate(
      { userId, cacheKey, expiresAt: { $gt: new Date() } },
      { $inc: { hits: 1 } },
      { returnDocument: 'after' }
    ).lean();
    if (!entry) return null;
    const cached = entry.result as CachedEvaluation;
    if (!Array.isArray(cached?.evaluations)) return null;
    const evaluations = cached.evaluations.map((item) => ({
      questionId: questionIds[item.questionIndex],
      score: item.score,
      feedback: item.feedback,
    }));
    if (evaluations.some((item) => !item.questionId)) return null;
    return { ...cached, evaluations };
  } catch {
    return null;
  }
}

export async function writeEvaluationCache(
  userId: string,
  cacheKey: string,
  promptVersion: string,
  questionIds: string[],
  result: EvaluationResult,
  now = new Date()
): Promise<void> {
  const indexById = new Map(questionIds.map((id, index) => [id, index]));
  const stored: CachedEvaluation = {
    ...result,
    evaluations: result.evaluations.map((item) => ({
      questionIndex: indexById.get(item.questionId) ?? -1,
      score: item.score,
      feedback: item.feedback,
    })),
  };
  if (stored.evaluations.some((item) => item.questionIndex < 0)) return;
  try {
    await EvaluationCacheModel.updateOne(
      { userId, cacheKey },
      {
        $set: {
          promptVersion,
          result: stored,
          expiresAt: new Date(now.getTime() + EVALUATION_CACHE_TTL_DAYS * 24 * 60 * 60 * 1000),
        },
        $setOnInsert: { hits: 0 },
      },
      { upsert: true }
    );
  } catch {
    // Bo dem chi de tiet kiem token / giu diem on dinh; ghi loi khong anh huong ket qua cham.
  }
}
