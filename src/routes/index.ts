// Tác dụng: Gom tất cả router con và gắn vào tiền tố /api/v1.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * Muốn biết một URL `/api/v1/<tiền tố>/...` do file nào xử lý: tìm tiền tố ở đây → mở file route tương ứng.
 * Trong file route: chuỗi middleware (authenticate → authorize → ownership → validate → rate limit/quota)
 * rồi tới hàm controller. Controller chỉ đọc req và gọi service; logic nghiệp vụ nằm ở services/<module>/.
 */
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
import adminProjectMapRoutes from './admin-project-map.route';
import adminAvatarServerRoutes from './admin-avatar-server.route';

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
router.use('/admin/project-map', adminProjectMapRoutes);
router.use('/admin/avatar-server', adminAvatarServerRoutes);

export default router;
