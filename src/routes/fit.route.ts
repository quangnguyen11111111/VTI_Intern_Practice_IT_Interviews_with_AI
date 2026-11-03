import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { container } from '../config/di';
import { FitController } from '../controllers/FitController';
import {
  acknowledgeFitAssessmentSchema,
  confirmRequirementSchema,
  createFitAssessmentSchema,
  fitAssessmentIdSchema,
  rewriteSuggestionSchema,
} from '../validators/fit.validator';
import { RateLimitMiddleware } from '../middlewares/rate-limit.middleware';
import { getEnv } from '../config/env';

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

router.post(
  '/',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  validate(createFitAssessmentSchema),
  fitRateLimit,
  fitController.create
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

export default router;
