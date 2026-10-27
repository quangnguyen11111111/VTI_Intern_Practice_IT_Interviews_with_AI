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
