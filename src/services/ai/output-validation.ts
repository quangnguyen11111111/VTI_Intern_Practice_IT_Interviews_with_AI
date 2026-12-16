// Tác dụng: Schema zod kiểm tra dữ liệu AI trả về (câu hỏi, chấm điểm) có đúng định dạng không trước
//   khi dùng.
import { z } from 'zod';
import { EvaluationResult, GeneratedQuestion } from '../../domain/interview/types';
import { GRADED_TURNS_MAX, QUESTION_COUNT } from '../../domain/interview/constants';
import { computeOverallScore, dimensionsConsistent } from '../../domain/interview/scoring';
import { AiInconsistentOutputError, AiProviderContractError } from './provider-errors';
import { logRejectedOutput } from './ai-output-log';

const localizedSchema = z.object({
  en: z.string().trim().min(1).max(4000),
  vi: z.string().trim().min(1).max(4000)
}).strict();

const generatedQuestionSchema = z.object({
  order: z.number().int().min(1).max(QUESTION_COUNT),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  category: z.string().trim().min(1).max(200).optional(),
  content: localizedSchema
}).strict();

const generatedQuestionsSchema = z.array(generatedQuestionSchema).length(QUESTION_COUNT).superRefine((questions, ctx) => {
  const orders = questions.map((question) => question.order).sort((a, b) => a - b);
  if (orders.some((order, index) => order !== index + 1)) {
    ctx.addIssue({
      code: 'custom',
      message: `Question orders must be unique and cover 1 through ${QUESTION_COUNT}`
    });
  }
});

const dimensionNameSchema = z.enum([
  'TECHNICAL_ACCURACY',
  'PROBLEM_SOLVING',
  'COMMUNICATION',
  'PRACTICAL_APPLICATION'
]);

const evaluationResultSchema = z.object({
  evaluations: z.array(z.object({
    questionId: z.string().regex(/^[a-f\d]{24}$/i),
    feedback: localizedSchema,
    score: z.number().min(0).max(10)
  }).strict()).min(1).max(Math.max(QUESTION_COUNT, GRADED_TURNS_MAX)),
  overallScore: z.number().min(0).max(10),
  dimensions: z.array(z.object({
    name: dimensionNameSchema,
    score: z.number().min(0).max(10),
    reasoning: z.string().trim().min(1).max(4000)
  }).strict()).length(4),
  // P5-3 (15/12/2026): lo trinh hoc do code dung (services/interview/learning-path.ts), khong lay tu AI.
  // Ket qua cu trong bo dem / provider cu con gui truong nay thi chap nhan roi bo.
  learningPath: z.unknown().optional()
}).strict();

const parseOrContractError = <T>(schema: z.ZodType<T>, value: unknown): T => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    // Chi log ma ly do + duong dan truong loi, khong in gia tri (output cham diem chua nhan xet ve cau tra loi).
    logRejectedOutput('OUTPUT_SCHEMA_INVALID', { error: parsed.error });
    throw new AiProviderContractError();
  }
  return parsed.data;
};

export const validateGeneratedQuestions = (value: unknown): GeneratedQuestion[] =>
  parseOrContractError(generatedQuestionsSchema, value);

// Cau hoi da gui di cham: id + giai doan/loai (de tinh trong so) + co tra loi hay khong.
export interface EvaluatedQuestionRef {
  id: string;
  phase?: string | null;
  kind?: string | null;
  // false = bo trong / bo qua -> diem cau ep ve 0 du AI cho bao nhieu.
  answered?: boolean;
}

// Kiem tra CUOI CUNG truoc khi luu diem (luong Outbox). Day la noi duy nhat quyet dinh diem luu DB:
// 1) dung khuon zod; 2) cham du va dung tap cau da gui; 3) cau bo trong = 0;
// 4) diem tong = computeOverallScore (domain/interview/scoring.ts), KHONG lay so AI dua;
// 5) 4 chieu phai khop diem tong, lech qua DIMENSION_TOLERANCE -> AiInconsistentOutputError (duoc thu lai).
export const validateEvaluationResult = (
  value: unknown,
  questions: EvaluatedQuestionRef[]
): EvaluationResult => {
  const result = parseOrContractError(evaluationResultSchema, value);
  const expected = questions.map((question) => question.id).sort();
  const actual = result.evaluations.map((evaluation) => evaluation.questionId).sort();
  const dimensionNames = result.dimensions.map((dimension) => dimension.name);

  if (
    new Set(actual).size !== actual.length ||
    actual.length !== expected.length ||
    actual.some((questionId, index) => questionId !== expected[index]) ||
    new Set(dimensionNames).size !== dimensionNames.length
  ) {
    logRejectedOutput('EVALUATION_ID_MISMATCH');
    throw new AiProviderContractError();
  }

  const refById = new Map(questions.map((question) => [question.id, question]));
  const evaluations = result.evaluations.map((evaluation) =>
    refById.get(evaluation.questionId)?.answered === false ? { ...evaluation, score: 0 } : evaluation
  );
  const overallScore = computeOverallScore(
    evaluations.map((evaluation) => ({
      score: evaluation.score,
      phase: refById.get(evaluation.questionId)?.phase,
      kind: refById.get(evaluation.questionId)?.kind,
    }))
  );

  if (!dimensionsConsistent(result.dimensions, overallScore)) {
    logRejectedOutput('EVALUATION_DIMENSIONS_INCONSISTENT');
    throw new AiInconsistentOutputError();
  }

  const { learningPath: _ignoredLearningPath, ...rest } = result;
  // learningPath rong o day; InterviewOperationProcessor dien lo trinh 0 token truoc khi luu.
  return { ...rest, evaluations, overallScore, learningPath: [] };
};
