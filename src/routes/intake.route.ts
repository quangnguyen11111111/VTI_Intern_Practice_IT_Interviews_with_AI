// Tác dụng: Khai báo API tải và quản lý JD/CV (/api/v1/intake). Các endpoint: POST /jd · POST /cv ·
//   GET /candidate-profiles · PATCH /candidate-profiles/:id · DELETE /candidate-profiles/:id · GET
//   /job-profiles · PATCH /job-profiles/:id · DELETE /job-profiles/:id
import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { uploadMiddleware, verifyDocumentSignature } from '../middlewares/upload.middleware';
import { IntakeQuotaMiddleware } from '../middlewares/intake-quota.middleware';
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

// Hạn mức tải JD/CV mỗi ngày (DAILY_INTAKE_QUOTA, mặc định 10). Giữ chỗ trước khi nhận file;
// response 2xx thì trừ hẳn (commit), lỗi hoặc client ngắt kết nối thì trả lại lượt (release).
// Đặt trước uploadMiddleware để người hết lượt bị chặn sớm, không tốn công parse file / gọi AI.
const intakeQuota = container.resolve(IntakeQuotaMiddleware).create();

router.post(
  '/jd',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  intakeQuota,
  uploadMiddleware.single('jdFile'),
  verifyDocumentSignature,
  validate(intakeJdSchema),
  intakeController.createJobRequirementProfile
);

router.post(
  '/cv',
  authenticate,
  authorize('CANDIDATE', 'INTERVIEWER'),
  intakeQuota,
  uploadMiddleware.single('cvFile'),
  verifyDocumentSignature,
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
