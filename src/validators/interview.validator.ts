// Tác dụng: Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API phỏng vấn (tạo phiên, trả
//   lời lượt, nộp bài, ...). Sai thì trả lỗi 400.
import { z } from 'zod';
import { MAX_FOCUS_SKILLS, QUESTION_COUNT } from '../domain/interview/constants';
import { emptyQuerySchema, idParamsSchema, objectIdSchema, resourceQuerySchema } from './common.validator';

const uniqueObjectIds = z
  .array(objectIdSchema)
  .min(1, 'Cần chọn ít nhất một công nghệ')
  .max(10, 'Chỉ được chọn tối đa 10 công nghệ')
  .refine((ids) => new Set(ids).size === ids.length, 'Danh sách công nghệ không được trùng lặp');

const setupBodySchema = z
  .object({
    jobPosition: objectIdSchema,
    level: objectIdSchema,
    techStacks: uniqueObjectIds,
    language: z.enum(['VI', 'EN']).default('VI'),
    secondsPerQuestion: z.coerce.number().int().min(60).max(600).default(300),
    strategy: z.enum(['STANDARD', 'ADAPTIVE']).default('STANDARD'),
    fitAssessmentId: objectIdSchema.optional(),
    mode: z.enum(['TARGET', 'CALIBRATED', 'GAP_FOCUSED']).optional(),
    // Nguoi dung tat "Bao cao do phu hop": van dung FitAssessment lam ngu canh cau hoi nhung bo qua buoc xac nhan da doc.
    skipFitReport: z.boolean().optional(),
    // 4.4: "Luyen chu de nay" — ky nang trong tam (SkillNode id), khong trung.
    focusSkillIds: z
      .array(objectIdSchema)
      .min(1)
      .max(MAX_FOCUS_SKILLS, `Chỉ luyện tối đa ${MAX_FOCUS_SKILLS} chủ đề một phiên`)
      .refine((ids) => new Set(ids).size === ids.length, 'Chủ đề không được trùng lặp')
      .optional(),
  })
  .strict()
  .refine((body) => !body.mode || !!body.fitAssessmentId, {
    message: 'Chế độ luyện tập chỉ dùng khi có đánh giá độ phù hợp JD/CV',
    path: ['mode'],
  })
  .refine((body) => !body.skipFitReport || !!body.fitAssessmentId, {
    message: 'skipFitReport chỉ dùng khi có đánh giá độ phù hợp JD/CV',
    path: ['skipFitReport'],
  })
  .refine((body) => !body.focusSkillIds || !body.fitAssessmentId, {
    message: 'Luyện chủ đề dùng luồng thủ công, không kèm đánh giá độ phù hợp JD/CV',
    path: ['focusSkillIds'],
  });



const jdSetupBodySchema = z
  .object({
    language: z.enum(['VI', 'EN']).default('VI'),
    secondsPerQuestion: z.coerce.number().int().min(60).max(600).default(300),
    strategy: z.enum(['STANDARD', 'ADAPTIVE']).default('STANDARD'),
  })
  .strict();

const answerSchema = z
  .object({
    questionId: objectIdSchema,
    candidateAnswer: z.string().trim().max(5000, 'Câu trả lời không được vượt quá 5000 ký tự'),
  })
  .strict();

const answersSchema = z
  .array(answerSchema)
  .min(1, 'Cần có ít nhất một câu trả lời')
  .max(QUESTION_COUNT, `Chỉ chấp nhận tối đa ${QUESTION_COUNT} câu trả lời`)
  .refine(
    (answers) => new Set(answers.map((answer) => answer.questionId)).size === answers.length,
    'Mỗi câu hỏi chỉ được xuất hiện một lần'
  );

const idempotencyKeySchema = z
  .string()
  .min(16, 'Idempotency-Key phải có ít nhất 16 ký tự')
  .max(128, 'Idempotency-Key không được vượt quá 128 ký tự')
  .regex(/^[\x21-\x7E]+$/, 'Idempotency-Key chỉ được chứa ký tự ASCII hiển thị');

const idempotencyHeadersSchema = z.object({
  'idempotency-key': idempotencyKeySchema,
}).passthrough();

const progressBodySchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
  answers: answersSchema,
}).strict();

const submitAnswerSchema = z.discriminatedUnion('state', [
  z.object({
    questionId: objectIdSchema,
    state: z.literal('ANSWERED'),
    candidateAnswer: z.string().trim().min(1).max(5000),
  }).strict(),
  z.object({
    questionId: objectIdSchema,
    state: z.literal('SKIPPED'),
  }).strict(),
]);

const submitBodySchema = z.object({
  expectedVersion: z.number().int().nonnegative(),
  answers: z.array(submitAnswerSchema)
    .length(QUESTION_COUNT, `Phải nộp snapshot đúng ${QUESTION_COUNT} câu hỏi`)
    .refine(
      (answers) => new Set(answers.map((answer) => answer.questionId)).size === answers.length,
      'Mỗi câu hỏi chỉ được xuất hiện một lần'
    ),
}).strict();

export const interviewCreateSchema = z.object({ body: setupBodySchema, query: emptyQuerySchema });
export const interviewJdCreateSchema = z.object({ body: jdSetupBodySchema, query: emptyQuerySchema });
export const interviewSetupSuggestionSchema = z.object({
  query: z.object({ fitAssessmentId: objectIdSchema }).strict(),
});
export const interviewGetSchema = z.object({ params: idParamsSchema, query: resourceQuerySchema });
// M1 (25/11/2026): /generate, /submit bat buoc Idempotency-Key; /progress bat buoc expectedVersion. Nhanh cu
// khong co cac truong nay (InterviewService + State pattern) da go, thieu -> 400 thay vi lang le di luong cu.
export const interviewActionSchema = z.object({
  body: z.object({}).strict().optional().default({}),
  params: idParamsSchema,
  query: emptyQuerySchema,
  headers: idempotencyHeadersSchema,
});
export const interviewProgressSchema = z.object({
  body: progressBodySchema,
  params: idParamsSchema,
  query: emptyQuerySchema,
});
export const interviewSubmitSchema = z.object({
  body: submitBodySchema,
  params: idParamsSchema,
  query: emptyQuerySchema,
  headers: idempotencyHeadersSchema,
});

// Phien hoi thoai: tra loi MOT luot. Bat buoc Idempotency-Key + expectedVersion (chong gui lap / tranh chap).
const turnBodySchema = z
  .object({
    expectedVersion: z.number().int().nonnegative(),
    questionId: objectIdSchema,
    candidateAnswer: z.string().trim().max(5000, 'Câu trả lời không được vượt quá 5000 ký tự').optional(),
    skipped: z.boolean().optional(),
    // P4-21: cach nhap cau tra loi (chi de thong ke, khong anh huong cham diem).
    inputMode: z.enum(['TEXT', 'VOICE', 'MIXED']).optional(),
    // CLARIFY-1: AUTO = server tu nhan ra cau hoi lai; CLARIFY = bam "Hoi lai"; ANSWER = chac chan la cau tra loi.
    intent: z.enum(['AUTO', 'ANSWER', 'CLARIFY']).optional(),
  })
  .strict()
  .refine((body) => body.intent !== 'CLARIFY' || (body.skipped !== true && (body.candidateAnswer ?? '').length > 0), {
    message: 'Cần nhập nội dung câu hỏi lại',
    path: ['candidateAnswer'],
  })
  .refine((body) => body.skipped === true || (body.candidateAnswer ?? '').length > 0, {
    message: 'Cần nhập câu trả lời hoặc chọn bỏ qua',
    path: ['candidateAnswer'],
  });

// P4-21: chuyen loi noi thanh chu (multipart: cac field den duoi dang chuoi).
// Tran cung 10 phut; gioi han thuc te (STT_MAX_DURATION_MS) do TranscriptionService ap dung.
export const TRANSCRIBE_DURATION_HARD_MAX_MS = 600_000;
export const interviewTranscribeSchema = z.object({
  body: z
    .object({
      questionId: objectIdSchema,
      language: z.enum(['VI', 'EN']).optional(),
      durationMs: z.coerce.number().int().min(300).max(TRANSCRIBE_DURATION_HARD_MAX_MS),
    })
    .strict(),
  params: idParamsSchema,
  query: emptyQuerySchema,
});

// CALL-1 C3: nguoi phong van ao. SDP offer cua trinh duyet (backend chuyen sang may dung hinh, khong luu).
export const AVATAR_SDP_MAX_LENGTH = 20_000;
export const avatarStatusSchema = z.object({
  params: idParamsSchema,
  query: emptyQuerySchema,
});
export const avatarOpenSchema = z.object({
  body: z
    .object({
      type: z.literal('offer'),
      sdp: z.string().min(10).max(AVATAR_SDP_MAX_LENGTH).startsWith('v=0'),
    })
    .strict(),
  params: idParamsSchema,
  query: emptyQuerySchema,
});
// Trinh duyet chi gui questionId; van ban cau hoi backend tu lay tu DB (khong cho gui van ban tuy y len avatar).
export const avatarSpeakSchema = z.object({
  // CLARIFY-1: part = CLARIFICATION -> doc loi lam ro MOI NHAT cua cau dang hoi (van do backend tu lay tu DB).
  body: z
    .object({
      questionId: objectIdSchema,
      language: z.enum(['VI', 'EN']).optional(),
      part: z.enum(['QUESTION', 'CLARIFICATION', 'FAREWELL']).optional(),
    })
    .strict(),
  params: idParamsSchema,
  query: emptyQuerySchema,
});
export const avatarEmptyBodySchema = z.object({
  body: z.object({}).strict().optional(),
  params: idParamsSchema,
  query: emptyQuerySchema,
});

// C1: cham lai phien da cham loi. Bat buoc Idempotency-Key + expectedVersion; khong nhan cau tra loi moi.
export const interviewRetryEvaluationSchema = z.object({
  body: z.object({ expectedVersion: z.number().int().nonnegative() }).strict(),
  params: idParamsSchema,
  query: emptyQuerySchema,
  headers: idempotencyHeadersSchema,
});

// M2: bo phien / ket thuc som. evaluateAnswered = true: cham phan da tra loi (phien hoi thoai, >= 2 cau chinh).
export const interviewAbandonSchema = z.object({
  body: z
    .object({
      expectedVersion: z.number().int().nonnegative(),
      evaluateAnswered: z.boolean().optional().default(false),
    })
    .strict(),
  params: idParamsSchema,
  query: emptyQuerySchema,
  headers: idempotencyHeadersSchema,
});

export const interviewTurnSchema = z.object({
  body: turnBodySchema,
  params: idParamsSchema,
  query: emptyQuerySchema,
  headers: idempotencyHeadersSchema,
});

const optionalTrimmedString = z.string().trim().min(1).optional();

/**
 * History date contract:
 * - YYYY-MM-DD is interpreted as 00:00:00.000 UTC.
 * - ISO date-time values must include Z or an explicit UTC offset.
 * - `from` is inclusive and `to` is exclusive.
 */
const dateQuery = z
  .string()
  .trim()
  .refine(
    (value) => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`));
      }
      if (!/([zZ]|[+-]\d{2}:?\d{2})$/.test(value)) return false;
      return !Number.isNaN(Date.parse(value));
    },
    'Ngày phải là YYYY-MM-DD hoặc ISO date-time có timezone',
  )
  .transform((value) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(`${value}T00:00:00.000Z`);
    }
    return new Date(value);
  })
  .optional();

export const interviewHistoryQuerySchema = z
  .object({
    query: z
      .object({
        page: z.coerce.number().int('Page phải là số nguyên').min(1, 'Page phải lớn hơn hoặc bằng 1').default(1),
        limit: z.coerce.number().int('Limit phải là số nguyên').min(1, 'Limit phải lớn hơn hoặc bằng 1').max(100, 'Limit không được vượt quá 100').default(10),
        role: optionalTrimmedString,
        level: optionalTrimmedString,
        technology: optionalTrimmedString,
        status: z.enum(['PENDING', 'GENERATING', 'IN_PROGRESS', 'EVALUATING', 'COMPLETED', 'FAILED', 'ABANDONED']).optional(),
        from: dateQuery,
        to: dateQuery,
        sort: z.enum(['newest', 'oldest']).default('newest'),
      })
      .strict(),
  })
  .superRefine((value, ctx) => {
    const { from, to } = value.query;
    if (from && to && from >= to) {
      ctx.addIssue({
        code: 'custom',
        path: ['query', 'to'],
        message: 'To phải lớn hơn From',
      });
    }
  });

export const interviewAnalyticsQuerySchema = z
  .object({
    query: z
      .object({
        role: optionalTrimmedString,
        level: optionalTrimmedString,
        technology: optionalTrimmedString,
        from: dateQuery,
        to: dateQuery,

        /**
         * Client-provided userId is intentionally accepted
         * but never used for ownership.
         *
         * Analytics ownership is always determined by the
         * authenticated user's id from req.user.
         */
        userId: optionalTrimmedString
      })
      .strict()
  })
  .superRefine((value, ctx) => {
    const { from, to } = value.query;

    if (from && to && from >= to) {
      ctx.addIssue({
        code: 'custom',
        path: ['query', 'to'],
        message: 'To phải lớn hơn From'
      });
    }
  });