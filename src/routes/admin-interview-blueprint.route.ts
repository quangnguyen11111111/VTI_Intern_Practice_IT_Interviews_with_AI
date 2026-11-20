// Tác dụng: Khai báo API admin blueprint phỏng vấn (/api/v1/admin/blueprints). Các endpoint: GET / ·
//   GET /:id · POST / · PUT /:id · POST /:id/publish · POST /:id/archive
import { Router } from 'express';
import { container } from '../config/di';
import { InterviewBlueprintController } from '../controllers/admin-interview-blueprint.controller';
import { validate } from '../middlewares/validate.middleware';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import {
  blueprintActionSchema,
  blueprintCreateSchema,
  blueprintGetSchema,
  blueprintListSchema,
  blueprintUpdateSchema,
} from '../validators/interview-blueprint.validator';

const router = Router();
const blueprintController = container.resolve(InterviewBlueprintController);

router.use(authenticate, requireAdmin);

router.get('/', validate(blueprintListSchema), blueprintController.getBlueprints);
router.get('/:id', validate(blueprintGetSchema), blueprintController.getBlueprintById);
router.post('/', validate(blueprintCreateSchema), blueprintController.createBlueprint);
router.put('/:id', validate(blueprintUpdateSchema), blueprintController.updateBlueprint);
router.post('/:id/publish', validate(blueprintActionSchema), blueprintController.publishBlueprint);
router.post('/:id/archive', validate(blueprintActionSchema), blueprintController.archiveBlueprint);

export default router;
