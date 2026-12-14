// Tác dụng: Danh sách luồng các chức năng phía NGƯỜI DÙNG (tài khoản, hồ sơ, tải JD/CV, báo cáo độ phù hợp, CV theo JD,
//   Đối chiếu CV & JD).
//   Mỗi chức năng một file trong thư mục `user/`; thứ tự trong mảng = thứ tự hiển thị trên sơ đồ.
import { FeatureFlowSpec } from '../flow-types';
import { flow as auth } from './user/auth';
import { flow as profile } from './user/profile';
import { flow as intake } from './user/intake';
import { flow as fitReport } from './user/fit-report';
import { flow as tailoredCv } from './user/tailored-cv';
import { flow as cvJdMatch } from './user/cv-jd-match';

export const USER_FLOWS: FeatureFlowSpec[] = [auth, profile, cvJdMatch, intake, fitReport, tailoredCv];
