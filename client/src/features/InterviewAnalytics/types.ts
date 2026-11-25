// Tác dụng: Kiểu dữ liệu trang thống kê phỏng vấn.
import type { InterviewAnalyticsResult } from '../../services/api/interviewApi';

export interface AnalyticsFilters {
  role?: string;
  level?: string;
  technology?: string;
  from?: string;
  to?: string;
}

export type { InterviewAnalyticsResult };
