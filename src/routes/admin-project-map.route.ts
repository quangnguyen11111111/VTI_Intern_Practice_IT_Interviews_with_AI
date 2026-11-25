// Tác dụng: Khai báo API admin sơ đồ luồng chức năng (/api/v1/admin/project-map). Các endpoint: GET /
import { Router } from 'express';

import { container } from '../config/di';
import { ProjectMapController } from '../controllers/admin-project-map.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { adminProjectMapSchema } from '../validators/admin.validator';

const router = Router();
const projectMapController = container.resolve(ProjectMapController);

router.use(authenticate, requireAdmin);

router.get('/', validate(adminProjectMapSchema), projectMapController.getProjectMap);

export default router;
