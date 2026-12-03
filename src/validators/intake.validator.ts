// Tác dụng: Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API tải và sửa JD/CV. Sai thì
//   trả lỗi 400.
import { z } from 'zod';
import { emptyQuerySchema, idParamsSchema, objectIdSchema } from './common.validator';

const labelSchema = z.string().trim().min(1).max(120).optional();
const pastedTextSchema = z.string().trim().min(50).max(20000).optional();

const intakeBodySchema = z
  .object({
    label: labelSchema,
    text: pastedTextSchema,
  })
  .strict();

export const intakeJdSchema = z.object({
  body: intakeBodySchema,
  query: emptyQuerySchema,
});

export const intakeCvSchema = z.object({
  body: intakeBodySchema,
  query: emptyQuerySchema,
});

export const profileListSchema = z.object({
  query: emptyQuerySchema,
});

export const profileIdSchema = z.object({
  params: idParamsSchema,
  query: emptyQuerySchema,
});

const necessitySchema = z.enum(['MUST', 'NICE', 'PLUS']);
const requirementCategorySchema = z.enum(['TECH', 'EXPERIENCE', 'EDUCATION', 'SOFT', 'LANGUAGE', 'OTHER']);

const jobRequirementSchema = z
  .object({
    id: z.string().trim().min(1).max(60),
    rawLabel: z.string().trim().min(1).max(500),
    skillIds: z.array(objectIdSchema).max(20).default([]),
    necessity: necessitySchema,
    minYears: z.number().min(0).max(60).nullable(),
    weight: z.number().min(0).max(1),
    category: requirementCategorySchema,
  })
  .strict();

const updateJobProfileBodySchema = z
  .object({
    label: z.string().trim().min(1).max(120).optional(),
    roleId: objectIdSchema.nullable().optional(),
    levelId: objectIdSchema.nullable().optional(),
    domain: z.string().trim().max(80).nullable().optional(),
    employmentType: z.string().trim().max(80).nullable().optional(),
    location: z.string().trim().max(120).nullable().optional(),
    requirements: z.array(jobRequirementSchema).min(1).max(100).optional(),
  })
  .strict()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Dữ liệu cập nhật không được để trống',
  });

export const updateJobProfileSchema = z.object({
  body: updateJobProfileBodySchema,
  params: idParamsSchema,
  query: emptyQuerySchema,
});

const evidenceSchema = z.enum(['EXPLICIT', 'INFERRED']);
const skillSourceSchema = z.enum(['SKILL_SECTION', 'EXPERIENCE', 'PROJECT', 'EDUCATION', 'CERT']);

const candidateSkillSchema = z
  .object({
    skillId: objectIdSchema,
    evidence: evidenceSchema,
    source: skillSourceSchema,
    yearsUsed: z.number().min(0).max(60).nullable(),
    lastUsedYear: z.number().int().min(1990).max(2100).nullable(),
    strength: z.number().min(0).max(1),
    mentions: z.number().int().min(0).max(1000),
    // H3: client gui lai nguyen dong da nhan; khong dung gia tri nay de tin la "da kiem" (server khong doi no).
    textVerified: z.boolean().nullable().optional(),
    // F-05: client gui lai nguyen dong; Fit dung de biet ky nang co o muc "Ky nang" khong.
    listedInSkillsSection: z.boolean().nullable().optional(),
  })
  .strict();

const updateCandidateProfileBodySchema = z
  .object({
    label: z.string().trim().min(1).max(120).optional(),
    totalYears: z.number().min(0).max(60).nullable().optional(),
    hasPortfolioLink: z.boolean().optional(),
    skills: z.array(candidateSkillSchema).max(200).optional(),
  })
  .strict()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Dữ liệu cập nhật không được để trống',
  });

export const updateCandidateProfileSchema = z.object({
  body: updateCandidateProfileBodySchema,
  params: idParamsSchema,
  query: emptyQuerySchema,
});
