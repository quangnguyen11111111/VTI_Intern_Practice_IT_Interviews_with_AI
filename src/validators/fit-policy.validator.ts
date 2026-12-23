// Tác dụng: Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API admin sửa bộ trọng số Fit.
//   Sai thì trả lỗi 400.
import { z } from 'zod';
import { emptyQuerySchema, idParamsSchema } from './common.validator';

export const CV_RULE_IDS = [
  'CV-R01', 'CV-R02', 'CV-R03', 'CV-R04', 'CV-R05',
  'CV-R06', 'CV-R07', 'CV-R08', 'CV-R09', 'CV-R10', 'CV-R11',
] as const;

const groupWeightsSchema = z
  .object({
    must: z.number().min(0).max(1),
    nice: z.number().min(0).max(1),
    domain: z.number().min(0).max(1),
  })
  .strict()
  .refine((value) => Math.abs(value.must + value.nice + value.domain - 1) < 1e-6, {
    message: 'Tổng groupWeights (must + nice + domain) phải bằng 1.0',
  });

const necessityDefaultWeightSchema = z
  .object({
    MUST: z.number().min(0).max(2),
    NICE: z.number().min(0).max(2),
    PLUS: z.number().min(0).max(2),
  })
  .strict();

const matchStrengthSchema = z
  .object({
    EXACT: z.number().min(0).max(1),
    HIERARCHY: z.number().min(0).max(1),
    RELATED: z.number().min(0).max(1),
  })
  .strict();

const recencyFactorSchema = z
  .object({
    withinYears1: z.number().min(0).max(1),
    withinYears3: z.number().min(0).max(1),
    older: z.number().min(0).max(1),
    unknown: z.number().min(0).max(1),
  })
  .strict();

const evidenceFactorSchema = z
  .object({
    EXPLICIT: z.number().min(0).max(1),
    INFERRED: z.number().min(0).max(1),
  })
  .strict();

const seniorityFactorSchema = z
  .object({
    atOrAbove: z.number().min(0).max(1),
    below1: z.number().min(0).max(1),
    below2OrMore: z.number().min(0).max(1),
  })
  .strict();

const bandsSchema = z
  .object({
    STRONG: z.number().min(0).max(100),
    MODERATE: z.number().min(0).max(100),
    STRETCH: z.number().min(0).max(100),
  })
  .strict()
  .refine((value) => value.STRONG > value.MODERATE && value.MODERATE > value.STRETCH, {
    message: 'Ngưỡng band phải giảm dần: STRONG > MODERATE > STRETCH',
  });

// FITJ-5: m của từng mức người phán, phải giảm dần theo thứ bậc DU ≥ MOT_PHAN ≥ CHUYEN_DOI.
const judgeLevelMatchSchema = z
  .object({
    DU: z.number().min(0).max(1),
    MOT_PHAN: z.number().min(0).max(1),
    CHUYEN_DOI: z.number().min(0).max(1),
  })
  .strict()
  .refine((value) => value.DU >= value.MOT_PHAN && value.MOT_PHAN >= value.CHUYEN_DOI, {
    message: 'judgeLevelMatch phải giảm dần: DU ≥ MOT_PHAN ≥ CHUYEN_DOI',
  });

export const updateFitPolicyBodySchema = z
  .object({
    groupWeights: groupWeightsSchema.optional(),
    necessityDefaultWeight: necessityDefaultWeightSchema.optional(),
    matchStrength: matchStrengthSchema.optional(),
    recencyFactor: recencyFactorSchema.optional(),
    evidenceFactor: evidenceFactorSchema.optional(),
    seniorityFactor: seniorityFactorSchema.optional(),
    bands: bandsSchema.optional(),
    blockerWeightThreshold: z.number().min(0).max(1).optional(),
    plusBonusMax: z.number().min(0).max(20).optional(),
    mustWeakestWeight: z.number().min(0).max(1).optional(),
    blockerMode: z.enum(['DOWNGRADE_BAND', 'NONE']).optional(),
    judgeLevelMatch: judgeLevelMatchSchema.optional(),
    enabledCvRules: z.array(z.enum(CV_RULE_IDS)).optional(),
  })
  .strict()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Dữ liệu cập nhật không được để trống',
  });

export const fitPolicyListSchema = z.object({ query: emptyQuerySchema });
export const fitPolicyIdSchema = z.object({ params: idParamsSchema, query: emptyQuerySchema });

export const updateFitPolicySchema = z.object({
  body: updateFitPolicyBodySchema,
  params: idParamsSchema,
  query: emptyQuerySchema,
});

export const createFitPolicyDraftSchema = z.object({
  query: emptyQuerySchema,
  body: z.object({}).strict().optional().default({}),
});

export const publishFitPolicySchema = z.object({
  params: idParamsSchema,
  query: emptyQuerySchema,
  body: z.object({}).strict().optional().default({}),
});
