// Tác dụng: Danh sách luồng các phần HỆ THỐNG chạy ngầm (khởi động, lớp bảo vệ request, outbox + job nền, lớp AI, script bảo trì).
//   Mỗi chức năng một file trong thư mục `system/`; thứ tự trong mảng = thứ tự hiển thị trên sơ đồ.
import { FeatureFlowSpec } from '../flow-types';
import { flow as startup } from './system/startup';
import { flow as requestGuards } from './system/request-guards';
import { flow as outboxJobs } from './system/outbox-jobs';
import { flow as aiLayer } from './system/ai-layer';
import { flow as maintenanceScripts } from './system/maintenance-scripts';

export const SYSTEM_FLOWS: FeatureFlowSpec[] = [startup, requestGuards, outboxJobs, aiLayer, maintenanceScripts];
