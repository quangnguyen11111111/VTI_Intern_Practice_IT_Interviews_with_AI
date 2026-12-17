// Tác dụng: Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API đánh giá độ phù hợp và CV
//   theo JD. Sai thì trả lỗi 400.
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

const cvText = (max: number) => z.string().max(max);
const cvList = (maxItems: number) => z.array(cvText(300)).max(maxItems);
const tailoredCvEntrySchema = z
  .object({
    title: cvText(200),
    subtitle: cvText(200),
    period: cvText(60),
    technologies: cvList(60),
    bullets: cvList(20),
  })
  .strict();

export const saveTailoredCvSchema = z.object({
  params: idParamsSchema,
  query: emptyQuerySchema,
  body: z
    .object({
      headline: cvText(200),
      summary: cvText(1500),
      skills: cvList(60),
      achievements: cvList(20),
      experiences: z.array(tailoredCvEntrySchema).max(15),
      projects: z.array(tailoredCvEntrySchema).max(15),
      educations: cvList(15),
      certifications: cvList(15),
      languages: cvList(15),
      // MATCH-6: câu đề xuất chưa duyệt (Giữ / Bỏ).
      pending: z
        .array(
          z
            .object({
              requirementId: requirementIdSchema,
              actionType: z.enum(['SURFACE', 'RENAME', 'QUANTIFY']),
              text: cvText(300),
              replaces: cvText(300).optional(),
            })
            .strict()
        )
        .max(60)
        .optional(),
    })
    .strict(),
});

export const listTailoredCvsSchema = z.object({
  query: emptyQuerySchema,
});

// MATCH-2 bước 4: "Gợi ý sửa tất cả"; items = các câu gợi ý client còn muốn viết lại (bỏ trống = mọi câu sửa được).
export const rewriteAllSchema = z.object({
  params: idParamsSchema,
  query: emptyQuerySchema,
  body: z
    .object({
      items: z
        .array(z.object({ requirementId: requirementIdSchema, actionType: z.enum(['SURFACE', 'RENAME', 'QUANTIFY']) }).strict())
        .max(50)
        .optional(),
    })
    .strict()
    .optional()
    .default({}),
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
