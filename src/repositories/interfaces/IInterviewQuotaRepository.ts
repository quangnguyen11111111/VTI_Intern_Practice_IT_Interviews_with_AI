// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu hạn mức số phiên phỏng vấn mỗi ngày. Bản cài
//   đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
export interface InterviewQuotaReservationResult {
  reserved: boolean;
  alreadyExists: boolean;
  used: number;
  limit: number;
}

export interface InterviewQuotaCommitResult {
  committed: boolean;
  alreadyCommitted: boolean;
}

export interface IInterviewQuotaRepository {
  reserve(
    userId: string,
    quotaDate: string,
    timezone: string,
    limit: number,
    idempotencyKey: string
  ): Promise<InterviewQuotaReservationResult>;

  commit(
    userId: string,
    quotaDate: string,
    idempotencyKey: string
  ): Promise<InterviewQuotaCommitResult>;

  release(
    userId: string,
    quotaDate: string,
    idempotencyKey: string
  ): Promise<boolean>;
}