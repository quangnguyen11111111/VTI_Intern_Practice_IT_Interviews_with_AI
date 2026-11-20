// Tác dụng: Khai báo API admin bộ trọng số Fit (/api/v1/admin/fit-policy). Các endpoint: GET / · GET
//   /:id · POST / · PATCH /:id · POST /:id/publish
import { Router } from 'express';
import { container } from '../config/di';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { FitPolicyAdminController } from '../controllers/admin-fit-policy.controller';
import {
  createFitPolicyDraftSchema,
  fitPolicyIdSchema,
  fitPolicyListSchema,
  publishFitPolicySchema,
  updateFitPolicySchema,
} from '../validators/fit-policy.validator';

const router = Router();
const fitPolicyAdminController = container.resolve(FitPolicyAdminController);

router.use(authenticate, requireAdmin);

router.get('/', validate(fitPolicyListSchema), fitPolicyAdminController.list);
router.get('/:id', validate(fitPolicyIdSchema), fitPolicyAdminController.getById);
router.post('/', validate(createFitPolicyDraftSchema), fitPolicyAdminController.createDraft);
router.patch('/:id', validate(updateFitPolicySchema), fitPolicyAdminController.update);
router.post('/:id/publish', validate(publishFitPolicySchema), fitPolicyAdminController.publish);

export default router;
