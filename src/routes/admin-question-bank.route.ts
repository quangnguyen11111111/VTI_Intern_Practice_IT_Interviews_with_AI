// Tác dụng: Khai báo API admin ngân hàng câu hỏi (/api/v1/admin/question-bank). Các endpoint: GET / ·
//   GET /:id · POST / · POST /ai-draft · PUT /:id · POST /:id/review · POST /:id/publish · POST
//   /:id/retire
import { Router } from 'express';
import { container } from '../config/di';
import { QuestionBankController } from '../controllers/admin-question-bank.controller';
import { validate } from '../middlewares/validate.middleware';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import {
  questionBankAiDraftSchema,
  questionBankCreateSchema,
  questionBankGetSchema,
  questionBankListSchema,
  questionBankPublishSchema,
  questionBankRetireSchema,
  questionBankReviewSchema,
  questionBankUpdateSchema,
} from '../validators/question-bank.validator';

const router = Router();
const questionBankController = container.resolve(QuestionBankController);

router.use(authenticate, requireAdmin);

router.get('/', validate(questionBankListSchema), questionBankController.list);
router.get('/:id', validate(questionBankGetSchema), questionBankController.getById);
router.post('/', validate(questionBankCreateSchema), questionBankController.create);
router.post('/ai-draft', validate(questionBankAiDraftSchema), questionBankController.aiDraft);
router.put('/:id', validate(questionBankUpdateSchema), questionBankController.update);
router.post('/:id/review', validate(questionBankReviewSchema), questionBankController.review);
router.post('/:id/publish', validate(questionBankPublishSchema), questionBankController.publish);
router.post('/:id/retire', validate(questionBankRetireSchema), questionBankController.retire);

export default router;
