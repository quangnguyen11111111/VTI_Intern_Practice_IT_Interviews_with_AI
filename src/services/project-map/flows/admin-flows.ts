// Tác dụng: Danh sách luồng các chức năng QUẢN TRỊ (người dùng, số liệu, prompt, cây kỹ năng, danh mục, Fit policy, ngân hàng câu hỏi, blueprint, máy GPU người phỏng vấn ảo, sơ đồ luồng).
//   Mỗi chức năng một file trong thư mục `admin/`; thứ tự trong mảng = thứ tự hiển thị trên sơ đồ.
import { FeatureFlowSpec } from '../flow-types';
import { flow as adminUsers } from './admin/admin-users';
import { flow as adminMetrics } from './admin/admin-metrics';
import { flow as adminSystemPrompts } from './admin/admin-system-prompts';
import { flow as adminSkillTaxonomy } from './admin/admin-skill-taxonomy';
import { flow as adminRoleLevelTech } from './admin/admin-role-level-tech';
import { flow as adminFitPolicy } from './admin/admin-fit-policy';
import { flow as adminQuestionBank } from './admin/admin-question-bank';
import { flow as adminBlueprints } from './admin/admin-blueprints';
import { flow as adminProjectMap } from './admin/admin-project-map';
import { flow as adminAvatarServer } from './admin/admin-avatar-server';

export const ADMIN_FLOWS: FeatureFlowSpec[] = [adminUsers, adminMetrics, adminSystemPrompts, adminSkillTaxonomy, adminRoleLevelTech, adminFitPolicy, adminQuestionBank, adminBlueprints, adminAvatarServer, adminProjectMap];
