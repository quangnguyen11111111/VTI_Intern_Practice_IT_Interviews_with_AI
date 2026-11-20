// Tác dụng: Gom tất cả router con và gắn vào tiền tố /api/v1.
import { Router } from 'express';

import roleRoutes from './role.route';
import levelRoutes from './level.route';
import technologyRoutes from './technology.route';
import interviewRoutes from './interview.route';
import authRoutes from './auth.route';
import profileRoutes from './profile.route';
import adminUserRoutes from './admin-user.route';
import adminSystemPromptRoutes from './admin-system-prompt.route';
import adminMetricsRoutes from './admin-metrics.route';
import adminSkillNodeRoutes from './admin-skill-node.route';
import intakeRoutes from './intake.route';
import fitRoutes from './fit.route';
import adminFitPolicyRoutes from './admin-fit-policy.route';
import adminInterviewBlueprintRoutes from './admin-interview-blueprint.route';
import adminQuestionBankRoutes from './admin-question-bank.route';

const router = Router();

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/roles', roleRoutes);
router.use('/levels', levelRoutes);
router.use('/technologies', technologyRoutes);
router.use('/interviews', interviewRoutes);
router.use('/intake', intakeRoutes);
router.use('/fit-assessments', fitRoutes);

router.use('/admin', adminMetricsRoutes);
router.use('/admin', adminUserRoutes);
router.use('/admin/prompts', adminSystemPromptRoutes);
router.use('/admin/skill-nodes', adminSkillNodeRoutes);
router.use('/admin/fit-policy', adminFitPolicyRoutes);
router.use('/admin/blueprints', adminInterviewBlueprintRoutes);
router.use('/admin/question-bank', adminQuestionBankRoutes);

export default router;
