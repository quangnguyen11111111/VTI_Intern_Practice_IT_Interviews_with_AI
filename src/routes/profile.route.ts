// Tác dụng: Khai báo API hồ sơ cá nhân (/api/v1/profile). Các endpoint: GET / · PATCH / · POST
//   /cv-consent
import { Router } from 'express';
import { getProfileHandler, updateProfileHandler, setCvConsentHandler } from '../controllers/profile.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { updateProfileSchema, cvConsentSchema } from '../validators/profile.validator';
import { catchAsync } from '../utils/catch-async';

const router = Router();

router.get('/', authenticate, catchAsync(getProfileHandler));
router.patch('/', authenticate, validate(updateProfileSchema), catchAsync(updateProfileHandler));
router.post('/cv-consent', authenticate, validate(cvConsentSchema), catchAsync(setCvConsentHandler));

export default router;
