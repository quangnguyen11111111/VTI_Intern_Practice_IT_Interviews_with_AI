// Tác dụng: Gom toàn bộ khai báo luồng theo thứ tự hiển thị trên sơ đồ (Người dùng → Phỏng vấn → Admin → Hệ thống).
//   Mỗi chức năng một file `flows/<nhóm>/<mã>.ts`; thêm chức năng mới thì tạo file đó, thêm vào file nhóm tương ứng
//   rồi chạy `npm run project-map:generate`.
import { FeatureFlowSpec } from '../flow-types';
import { ADMIN_FLOWS } from './admin-flows';
import { INTERVIEW_FLOWS } from './interview-flows';
import { SYSTEM_FLOWS } from './system-flows';
import { USER_FLOWS } from './user-flows';

export const PROJECT_FLOWS: FeatureFlowSpec[] = [...USER_FLOWS, ...INTERVIEW_FLOWS, ...ADMIN_FLOWS, ...SYSTEM_FLOWS];
