// Tác dụng: Khai báo API hồ sơ cá nhân (/api/v1/profile). Các endpoint: GET / · PATCH / · DELETE / (xoá
//   tài khoản, M3) · POST /cv-consent
import { Router } from 'express';
import { getProfileHandler, updateProfileHandler, setCvConsentHandler, deleteAccountHandler } from '../controllers/profile.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { updateProfileSchema, cvConsentSchema, deleteAccountSchema } from '../validators/profile.validator';
import { catchAsync } from '../utils/catch-async';

const router = Router();

router.get('/', authenticate, catchAsync(getProfileHandler));
router.patch('/', authenticate, validate(updateProfileSchema), catchAsync(updateProfileHandler));
router.delete('/', authenticate, validate(deleteAccountSchema), catchAsync(deleteAccountHandler));
router.post('/cv-consent', authenticate, validate(cvConsentSchema), catchAsync(setCvConsentHandler));

export default router;
