// Tác dụng: Khai báo API danh mục cấp độ (/api/v1/levels). Các endpoint: GET / · GET /:id · POST / ·
//   PUT /:id · DELETE /:id
import { Router } from 'express';
import { container } from '../config/di';
import { LevelController } from '../controllers/level.controller';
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
const levelController = container.resolve(LevelController);

router.get('/', authenticate, validate(taxonomyListSchema), levelController.getLevels);
router.get('/:id', authenticate, validate(taxonomyGetSchema), levelController.getLevelById);
router.post('/', authenticate, authorize('ADMIN'), validate(taxonomyCreateSchema), levelController.createLevel);
router.put('/:id', authenticate, authorize('ADMIN'), validate(taxonomyUpdateSchema), levelController.updateLevel);
router.delete('/:id', authenticate, authorize('ADMIN'), validate(taxonomyDeleteSchema), levelController.deleteLevel);

export default router;
