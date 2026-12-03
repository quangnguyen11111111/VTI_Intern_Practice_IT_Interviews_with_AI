// Tác dụng: Khai báo API danh mục vị trí công việc (/api/v1/roles). Các endpoint: GET / · GET /:id ·
//   POST / · PUT /:id · DELETE /:id
import { Router } from 'express';
import { container } from '../config/di';
import { RoleController } from '../controllers/role.controller';
import { validate } from '../middlewares/validate.middleware';
import {
  taxonomyCreateSchema,
  taxonomyDeleteSchema,
  taxonomyGetSchema,
  taxonomyListSchema,
  taxonomyUpdateSchema,
} from '../validators/taxonomy.validator';
import { authenticate, authorize } from '../middlewares/auth.middleware';

// F-12 (03/12/2026): authenticate dung TRUOC validate, de goi khong dang nhap luon nhan 401 (truoc day id sai
// tra 400 VALIDATION_ERROR, lo cau truc tham so cho nguoi chua dang nhap).
const router = Router();
const roleController = container.resolve(RoleController);

router.get('/', authenticate, validate(taxonomyListSchema), roleController.getRoles);
router.get('/:id', authenticate, validate(taxonomyGetSchema), roleController.getRoleById);
router.post('/', authenticate, authorize('ADMIN'), validate(taxonomyCreateSchema), roleController.createRole);
router.put('/:id', authenticate, authorize('ADMIN'), validate(taxonomyUpdateSchema), roleController.updateRole);
router.delete('/:id', authenticate, authorize('ADMIN'), validate(taxonomyDeleteSchema), roleController.deleteRole);

export default router;
