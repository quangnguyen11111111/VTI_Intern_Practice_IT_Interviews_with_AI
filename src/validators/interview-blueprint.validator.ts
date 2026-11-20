// Tác dụng: Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API admin quản lý blueprint
//   phỏng vấn. Sai thì trả lỗi 400.
import { z } from 'zod';
import { idParamsSchema, objectIdSchema, emptyQuerySchema } from './common.validator';

const statusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);

const difficultyMatrixSchema = z
  .object({
    1: z.number().int().min(0),
    2: z.number().int().min(0),
    3: z.number().int().min(0),
    4: z.number().int().min(0),
    5: z.number().int().min(0),
  })
  .strict();

const typeQuotaSchema = z
  .object({
    THEORY: z.number().int().min(0).optional(),
    PRACTICAL: z.number().int().min(0).optional(),
    PROJECT: z.number().int().min(0).optional(),
    SCENARIO: z.number().int().min(0).optional(),
    SYSTEM_DESIGN: z.number().int().min(0).optional(),
    DEBUG: z.number().int().min(0).optional(),
    MCQ: z.number().int().min(0).optional(),
    DISCOVERY: z.number().int().min(0).optional(),
  })
  .strict();

const questionMixSchema = z
  .object({
    verifyClaimed: z.number().min(0).max(1),
    probeGap: z.number().min(0).max(1),
    cvGrounded: z.number().min(0).max(1),
  })
  .strict()
  .refine((mix) => Math.abs(mix.verifyClaimed + mix.probeGap + mix.cvGrounded - 1) <= 1e-6, {
    message: 'questionMix phải có tổng bằng 1.0',
  });

const blueprintListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(200).default(20),
    status: statusSchema.optional(),
    roleId: objectIdSchema.optional(),
    levelId: objectIdSchema.optional(),
  })
  .strict();

const blueprintBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    roleId: objectIdSchema,
    levelId: objectIdSchema,
    questionCount: z.number().int().min(1).max(50),
    difficultyMatrix: difficultyMatrixSchema,
    typeQuota: typeQuotaSchema.default({}),
    minTechCoverage: z.number().min(0).max(1),
    recencyCooldownSessions: z.number().int().min(0).max(100),
    probeBudget: z.number().int().min(0).max(20),
    questionMix: questionMixSchema.nullable().optional(),
    status: statusSchema.optional(),
  })
  .strict()
  .refine(
    (body) => {
      const total = body.difficultyMatrix[1] + body.difficultyMatrix[2] + body.difficultyMatrix[3] + body.difficultyMatrix[4] + body.difficultyMatrix[5];
      return total === body.questionCount;
    },
    { message: 'Tổng difficultyMatrix phải bằng questionCount', path: ['difficultyMatrix'] }
  );

const blueprintUpdateBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    roleId: objectIdSchema.optional(),
    levelId: objectIdSchema.optional(),
    questionCount: z.number().int().min(1).max(50).optional(),
    difficultyMatrix: difficultyMatrixSchema.optional(),
    typeQuota: typeQuotaSchema.optional(),
    minTechCoverage: z.number().min(0).max(1).optional(),
    recencyCooldownSessions: z.number().int().min(0).max(100).optional(),
    probeBudget: z.number().int().min(0).max(20).optional(),
    questionMix: questionMixSchema.nullable().optional(),
    status: statusSchema.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Dữ liệu cập nhật không được để trống')
  .refine(
    (body) => {
      if (!body.difficultyMatrix || body.questionCount === undefined) return true;
      const total = body.difficultyMatrix[1] + body.difficultyMatrix[2] + body.difficultyMatrix[3] + body.difficultyMatrix[4] + body.difficultyMatrix[5];
      return total === body.questionCount;
    },
    { message: 'Tổng difficultyMatrix phải bằng questionCount', path: ['difficultyMatrix'] }
  );

export const blueprintListSchema = z.object({ query: blueprintListQuerySchema });
export const blueprintGetSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });
export const blueprintCreateSchema = z.object({ body: blueprintBodySchema, params: z.object({}).strict(), query: emptyQuerySchema });
export const blueprintUpdateSchema = z.object({ body: blueprintUpdateBodySchema, params: idParamsSchema, query: emptyQuerySchema });
export const blueprintActionSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });
