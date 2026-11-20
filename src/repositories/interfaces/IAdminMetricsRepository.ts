// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu số liệu thống kê cho trang quản trị. Bản cài
//   đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
export interface AdminMetricsDateRange {
  from: Date;
  to: Date;
}

export interface AdminUserMetrics {
  total: number;
  active: number;
  locked: number;
  inactive: number;
}

export interface AdminInterviewMetrics {
  total: number;
  byStatus: {
    PENDING: number;
    GENERATING: number;
    IN_PROGRESS: number;
    EVALUATING: number;
    COMPLETED: number;
    FAILED: number;
  };
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
}

export interface IAdminMetricsRepository {
  /**
   * User metric hiện là snapshot tại thời điểm hiện tại,
   * chưa áp dụng bộ lọc thời gian.
   */
  getUserMetrics(): Promise<AdminUserMetrics>;

  /**
   * Interview lọc theo createdAt và dùng [from, to)
   * để tránh đếm trùng tại thời điểm biên.
   */
  getInterviewMetrics(
    range: AdminMetricsDateRange
  ): Promise<AdminInterviewMetrics>;
}