// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu lịch sử các phiên phỏng vấn. Bản cài đặt thật
//   nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { InterviewStatus } from '../../domain/interview/IInterviewState';

export interface InterviewHistoryQuery {
  page: number;
  limit: number;
  role?: string;
  level?: string;
  technology?: string;
  status?: InterviewStatus;
  /** Inclusive UTC boundary. */
  from?: Date;
  /** Exclusive UTC boundary. */
  to?: Date;
  sort: 'newest' | 'oldest';
}

export interface InterviewHistoryItem {
  sessionId: string;
  /** Interview Role / Job Position identifier. */
  role?: string;
  /** Interview Level identifier. */
  level?: string;
  /** Technology identifiers. */
  technologies: string[];
  score: number | null;
  status: InterviewStatus;
  // C1: client phan biet phien cham loi (cham lai duoc) voi phien sinh cau loi.
  failedStage: 'GENERATION' | 'EVALUATION' | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface InterviewHistoryResult {
  items: InterviewHistoryItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface IInterviewHistoryRepository {
  findHistory(
    userId: string,
    query: InterviewHistoryQuery
  ): Promise<InterviewHistoryResult>;
}
