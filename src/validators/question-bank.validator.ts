// Tác dụng: Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API admin ngân hàng câu hỏi.
//   Sai thì trả lỗi 400.
import { z } from 'zod';
import { idParamsSchema, objectIdSchema, emptyQuerySchema } from './common.validator';

const questionTypeSchema = z.enum([
  'THEORY',
  'PRACTICAL',
  'PROJECT',
  'SCENARIO',
  'SYSTEM_DESIGN',
  'DEBUG',
  'MCQ',
  'DISCOVERY',
]);

const statusSchema = z.enum(['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'RETIRED']);

const localizedSchema = z.object({ en: z.string().trim().min(1).max(4000), vi: z.string().trim().min(1).max(4000) }).strict();

const expectedKeyPointSchema = z
  .object({
    id: z.string().trim().min(1).max(40).optional(),
    label: z.object({ en: z.string().trim().min(1).max(200), vi: z.string().trim().min(1).max(200) }).strict(),
    weight: z.number().min(0).max(1),
    required: z.boolean(),
    aliases: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
    // F-01 (30/11/2026): phat bieu SAI hay gap, cu phap "cum + cum".
    misconceptions: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
    skillId: objectIdSchema.nullable().optional(),
  })
  .strict();

const followUpSchema = z
  .object({
    whenCoverageBelow: z.number().min(0).max(1),
    questionRef: objectIdSchema.nullable().optional(),
    text: z.object({ en: z.string().trim().min(1).max(500), vi: z.string().trim().min(1).max(500) }).strict(),
    // F-06 (30/11/2026): muc dich cau noi tiep + y chinh nham toi (form admin chua sua, giu nguyen khi gui lai).
    purpose: z.enum(['GAP', 'DEEPEN']).optional(),
    targetKeyPointId: z.string().trim().min(1).max(20).nullable().optional(),
  })
  .strict();

const mcqOptionSchema = z
  .object({
    label: z.object({ en: z.string().trim().min(1).max(300), vi: z.string().trim().min(1).max(300) }).strict(),
    isCorrect: z.boolean(),
  })
  .strict();

const questionBankListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(200).default(20),
    status: statusSchema.optional(),
    type: questionTypeSchema.optional(),
    roleId: objectIdSchema.optional(),
    levelId: objectIdSchema.optional(),
    technologyId: objectIdSchema.optional(),
    skillId: objectIdSchema.optional(),
    search: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

const questionBankCreateBodySchema = z
  .object({
    content: localizedSchema,
    roleIds: z.array(objectIdSchema).min(1).max(20),
    levelIds: z.array(objectIdSchema).min(1).max(20),
    technologyIds: z.array(objectIdSchema).max(20).default([]),
    skillIds: z.array(objectIdSchema).max(20).default([]),
    difficulty: z.number().int().min(1).max(5),
    type: questionTypeSchema,
    estimatedSeconds: z.number().int().min(10).max(3600),
    expectedKeyPoints: z.array(expectedKeyPointSchema).max(10).default([]),
    followUps: z.array(followUpSchema).max(10).default([]),
    mcqOptions: z.array(mcqOptionSchema).max(10).default([]),
    modelAnswer: localizedSchema,
  })
  .strict();

const questionBankUpdateBodySchema = z
  .object({
    content: localizedSchema.optional(),
    roleIds: z.array(objectIdSchema).min(1).max(20).optional(),
    levelIds: z.array(objectIdSchema).min(1).max(20).optional(),
    technologyIds: z.array(objectIdSchema).max(20).optional(),
    skillIds: z.array(objectIdSchema).max(20).optional(),
    difficulty: z.number().int().min(1).max(5).optional(),
    type: questionTypeSchema.optional(),
    estimatedSeconds: z.number().int().min(10).max(3600).optional(),
    expectedKeyPoints: z.array(expectedKeyPointSchema).max(10).optional(),
    followUps: z.array(followUpSchema).max(10).optional(),
    mcqOptions: z.array(mcqOptionSchema).max(10).optional(),
    modelAnswer: localizedSchema.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Dữ liệu cập nhật không được để trống');

const aiDraftBodySchema = z
  .object({
    roleCode: z.string().trim().min(1).max(50),
    levelCode: z.string().trim().min(1).max(50),
    skillCodes: z.array(z.string().trim().min(1).max(50)).min(1).max(10),
    count: z.coerce.number().int().min(1).max(20),
  })
  .strict();

export const questionBankListSchema = z.object({ query: questionBankListQuerySchema });
export const questionBankGetSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });
export const questionBankCreateSchema = z.object({ body: questionBankCreateBodySchema, query: emptyQuerySchema });
export const questionBankUpdateSchema = z.object({
  body: questionBankUpdateBodySchema,
  params: idParamsSchema,
  query: emptyQuerySchema,
});
export const questionBankAiDraftSchema = z.object({ body: aiDraftBodySchema, query: emptyQuerySchema });
export const questionBankReviewSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });
export const questionBankPublishSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });
export const questionBankRetireSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });
