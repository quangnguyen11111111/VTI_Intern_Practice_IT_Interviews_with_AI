// Tác dụng: Khai báo API đánh giá độ phù hợp CV ↔ JD và CV theo JD (/api/v1/fit-assessments). Các
//   endpoint: POST / · GET /tailored-cvs · GET /:id · POST /:id/acknowledge · GET /:id/compare · POST
//   /:id/confirmations · GET /:id/tailored-cv · PUT /:id/tailored-cv · POST /:id/rewrite-suggestions · POST
//   /:id/rewrite-suggestions/all
import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { container } from '../config/di';
import { FitController } from '../controllers/fit.controller';
import {
  acknowledgeFitAssessmentSchema,
  confirmRequirementSchema,
  createFitAssessmentSchema,
  fitAssessmentIdSchema,
  listTailoredCvsSchema,
  rewriteAllSchema,
  rewriteSuggestionSchema,
  saveTailoredCvSchema,
} from '../validators/fit.validator';
import { RateLimitMiddleware } from '../middlewares/rate-limit.middleware';
import { getEnv } from '../config/env';
import { IntakeQuotaMiddleware } from '../middlewares/intake-quota.middleware';

const router = Router();
const fitController = container.resolve(FitController);

const env = getEnv();

const rateLimitMiddleware = container.resolve(RateLimitMiddleware);

// P1-26: FitEngine is deterministic (no AI call), so only the short-window
// throttle applies here - no separate daily AI quota is needed.
const fitRateLimit = rateLimitMiddleware.create({
  keyPrefix: 'intake:fit',
  limit: env.RATE_LIMIT_INTAKE_MAX,
  windowMs: env.RATE_LIMIT_INTAKE_WINDOW_MS,
  keyGenerator: (req) => (req.user ? req.user._id.toString() : req.ip || 'unknown')
});

// Draft autosave (debounced on the client): its own bucket so editing never starves intake/fit calls.
const tailoredCvSaveRateLimit = rateLimitMiddleware.create({
  keyPrefix: 'fit:tailored-cv',
  limit: 30,
  windowMs: 60_000,
  keyGenerator: (req) => (req.user ? req.user._id.toString() : req.ip || 'unknown')
});

router.post(
  '/',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(createFitAssessmentSchema),
  fitRateLimit,
  fitController.create
);

// Must be declared before '/:id'.
router.get(
  '/tailored-cvs',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(listTailoredCvsSchema),
  fitController.listTailoredCvs
);

router.get(
  '/:id',
  authenticate,
  validate(fitAssessmentIdSchema),
  fitController.getById
);

router.post(
  '/:id/acknowledge',
  authenticate,
  validate(acknowledgeFitAssessmentSchema),
  fitController.acknowledge
);

router.get(
  '/:id/compare',
  authenticate,
  validate(fitAssessmentIdSchema),
  fitController.compare
);

router.post(
  '/:id/confirmations',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(confirmRequirementSchema),
  fitController.confirmRequirement
);

// "CV theo JD" draft: deterministic (no AI call).
router.get(
  '/:id/tailored-cv',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(fitAssessmentIdSchema),
  fitController.getTailoredCv
);

router.put(
  '/:id/tailored-cv',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(saveTailoredCvSchema),
  tailoredCvSaveRateLimit,
  fitController.saveTailoredCv
);

// Calls the AI provider (one short prompt per gap), so it shares the intake throttle; on AI failure
// the service answers with a deterministic template instead of an error.
router.post(
  '/:id/rewrite-suggestions',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(rewriteSuggestionSchema),
  fitRateLimit,
  fitController.suggestRewrite
);

// MATCH-2 bước 4: một lần gọi AI cho mọi dòng → tính một lượt hạn mức ngày của intake (DAILY_INTAKE_QUOTA). Lỗi (AI hỏng
// → 503, không còn gì để sửa → 409) thì middleware trả lại lượt.
const intakeQuota = container.resolve(IntakeQuotaMiddleware).create();
router.post(
  '/:id/rewrite-suggestions/all',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(rewriteAllSchema),
  fitRateLimit,
  intakeQuota,
  fitController.suggestRewriteAll
);

export default router;
