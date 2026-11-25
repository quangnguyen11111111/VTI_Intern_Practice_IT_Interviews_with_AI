// Tác dụng: Kiểu dữ liệu trang lịch sử phỏng vấn (bộ lọc, sắp xếp) và `isRetryableFailure` (phiên chấm lỗi, chấm lại được).
import type {
  InterviewHistoryItem,
  InterviewHistoryStatus,
} from '../../services/api/interviewApi';

export type HistorySort = 'newest' | 'oldest';

export interface HistoryFilters {
  page: number;
  limit: number;
  role: string;
  level: string;
  technology: string;
  status: InterviewHistoryStatus | '';
  from: string;
  to: string;
  sort: HistorySort;
}

export type { InterviewHistoryItem, InterviewHistoryStatus };

// C1: phien AI cham loi (FAILED + failedStage EVALUATION) van mo duoc de xem cau tra loi va cham lai.
export const isRetryableFailure = (item: Pick<InterviewHistoryItem, 'status' | 'failedStage'>): boolean =>
  item.status === 'FAILED' && item.failedStage === 'EVALUATION';
