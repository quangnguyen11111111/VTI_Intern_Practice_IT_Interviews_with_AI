// Tác dụng: Khai báo API tải và quản lý JD/CV (/api/v1/intake). Các endpoint: POST /jd · POST /cv ·
//   GET /candidate-profiles · PATCH /candidate-profiles/:id · DELETE /candidate-profiles/:id · GET
//   /job-profiles · PATCH /job-profiles/:id · DELETE /job-profiles/:id
import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { uploadMiddleware } from '../middlewares/upload.middleware';
import { container } from '../config/di';
import { IntakeController } from '../controllers/intake.controller';
import {
  intakeCvSchema,
  intakeJdSchema,
  profileIdSchema,
  profileListSchema,
  updateCandidateProfileSchema,
  updateJobProfileSchema,
} from '../validators/intake.validator';

const router = Router();
const intakeController = container.resolve(IntakeController);

router.post(
  '/jd',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  uploadMiddleware.single('jdFile'),
  validate(intakeJdSchema),
  intakeController.createJobRequirementProfile
);

router.post(
  '/cv',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  uploadMiddleware.single('cvFile'),
  validate(intakeCvSchema),
  intakeController.createCandidateProfile
);

router.get(
  '/candidate-profiles',
  authenticate,
  validate(profileListSchema),
  intakeController.listCandidateProfiles
);

router.patch(
  '/candidate-profiles/:id',
  authenticate,
  validate(updateCandidateProfileSchema),
  intakeController.updateCandidateProfile
);

router.delete(
  '/candidate-profiles/:id',
  authenticate,
  validate(profileIdSchema),
  intakeController.deleteCandidateProfile
);

router.get(
  '/job-profiles',
  authenticate,
  validate(profileListSchema),
  intakeController.listJobProfiles
);

router.patch(
  '/job-profiles/:id',
  authenticate,
  validate(updateJobProfileSchema),
  intakeController.updateJobRequirementProfile
);

router.delete(
  '/job-profiles/:id',
  authenticate,
  validate(profileIdSchema),
  intakeController.deleteJobProfile
);

export default router;
