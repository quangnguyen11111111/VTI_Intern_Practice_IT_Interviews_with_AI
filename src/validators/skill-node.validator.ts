// Tác dụng: Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API admin cây kỹ năng. Sai thì
//   trả lỗi 400.
import { z } from 'zod';
import { idParamsSchema, objectIdSchema, emptyQuerySchema } from './common.validator';

const skillNodeKindSchema = z.enum([
  'LANGUAGE',
  'FRAMEWORK',
  'LIBRARY',
  'TOOL',
  'PLATFORM',
  'CONCEPT',
  'DATABASE',
  'METHODOLOGY',
  'SOFT_SKILL',
  'DOMAIN',
]);

const skillNodeStatusSchema = z.enum(['ACTIVE', 'PENDING_REVIEW', 'INACTIVE']);

const aliasSchema = z.string().trim().min(1).max(80);

const skillNodeListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(1000).default(20),
    status: skillNodeStatusSchema.optional(),
    kind: skillNodeKindSchema.optional(),
    search: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

const skillNodeUpdateBodySchema = z
  .object({
    name: z.object({ en: z.string().trim().min(1).max(120), vi: z.string().trim().min(1).max(120) }).optional(),
    kind: skillNodeKindSchema.optional(),
    aliases: z.array(aliasSchema).min(1).max(50).optional(),
    parentId: objectIdSchema.nullable().optional(),
    relatedIds: z.array(objectIdSchema).max(50).optional(),
    technologyId: objectIdSchema.nullable().optional(),
    roleIds: z.array(objectIdSchema).max(50).optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Dữ liệu cập nhật không được để trống');

export const skillNodeListSchema = z.object({ query: skillNodeListQuerySchema });
export const skillNodeGetSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });
export const skillNodeUpdateSchema = z.object({
  body: skillNodeUpdateBodySchema,
  params: idParamsSchema,
  query: emptyQuerySchema,
});
export const skillNodeApproveSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });
