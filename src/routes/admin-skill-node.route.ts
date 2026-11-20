import { Router } from 'express';
import { container } from '../config/di';
import { SkillNodeController } from '../controllers/admin-skill-node.controller';
import { validate } from '../middlewares/validate.middleware';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import {
  skillNodeApproveSchema,
  skillNodeGetSchema,
  skillNodeListSchema,
  skillNodeUpdateSchema,
} from '../validators/skill-node.validator';

const router = Router();
const skillNodeController = container.resolve(SkillNodeController);

router.use(authenticate, requireAdmin);

router.get('/', validate(skillNodeListSchema), skillNodeController.getSkillNodes);
router.get('/:id', validate(skillNodeGetSchema), skillNodeController.getSkillNodeById);
router.put('/:id', validate(skillNodeUpdateSchema), skillNodeController.updateSkillNode);
router.post('/:id/approve', validate(skillNodeApproveSchema), skillNodeController.approveSkillNode);

export default router;
