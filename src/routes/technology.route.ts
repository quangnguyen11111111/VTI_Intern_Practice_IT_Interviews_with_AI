// Tác dụng: Khai báo API danh mục công nghệ (/api/v1/technologies). Các endpoint: GET / · GET /:id ·
//   POST / · PUT /:id · DELETE /:id
import { Router } from 'express';
import { container } from '../config/di';
import { TechnologyController } from '../controllers/technology.controller';
import { validate } from '../middlewares/validate.middleware';
import {
  taxonomyDeleteSchema,
  taxonomyGetSchema,
  technologyCreateSchema,
  technologyListSchema,
  technologyUpdateSchema,
} from '../validators/taxonomy.validator';
import { authenticate, authorize } from '../middlewares/auth.middleware';

// F-12 (03/12/2026): authenticate dung TRUOC validate, de goi khong dang nhap luon nhan 401 (truoc day id sai
// tra 400 VALIDATION_ERROR, lo cau truc tham so cho nguoi chua dang nhap).
const router = Router();
const technologyController = container.resolve(TechnologyController);

router.get('/', authenticate, validate(technologyListSchema), technologyController.getTechnologies);
router.get('/:id', authenticate, validate(taxonomyGetSchema), technologyController.getTechnologyById);
router.post('/', authenticate, authorize('ADMIN'), validate(technologyCreateSchema), technologyController.createTechnology);
router.put('/:id', authenticate, authorize('ADMIN'), validate(technologyUpdateSchema), technologyController.updateTechnology);
router.delete('/:id', authenticate, authorize('ADMIN'), validate(taxonomyDeleteSchema), technologyController.deleteTechnology);

export default router;
