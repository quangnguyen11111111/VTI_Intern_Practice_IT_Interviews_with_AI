import { z } from 'zod';
import { emptyQuerySchema, idParamsSchema, objectIdSchema } from './common.validator';

export const createFitAssessmentSchema = z.object({
  body: z
    .object({
      candidateProfileId: objectIdSchema,
      jobProfileId: objectIdSchema,
    })
    .strict(),
  query: emptyQuerySchema,
});

export const fitAssessmentIdSchema = z.object({
  params: idParamsSchema,
  query: emptyQuerySchema,
});

export const acknowledgeFitAssessmentSchema = z.object({
  params: idParamsSchema,
  query: emptyQuerySchema,
  body: z.object({}).strict().optional().default({}),
});

const requirementIdSchema = z.string().trim().regex(/^REQ-\d{2,3}$/, 'requirementId không hợp lệ');

export const confirmRequirementSchema = z.object({
  params: idParamsSchema,
  query: emptyQuerySchema,
  body: z
    .object({
      requirementId: requirementIdSchema,
      answer: z.enum(['HAVE', 'NOT_HAVE']),
    })
    .strict(),
});

export const rewriteSuggestionSchema = z.object({
  params: idParamsSchema,
  query: emptyQuerySchema,
  body: z
    .object({
      requirementId: requirementIdSchema,
      actionType: z.enum(['SURFACE', 'RENAME', 'QUANTIFY']).optional(),
      sourceText: z.string().max(1000).optional(),
    })
    .strict(),
});
