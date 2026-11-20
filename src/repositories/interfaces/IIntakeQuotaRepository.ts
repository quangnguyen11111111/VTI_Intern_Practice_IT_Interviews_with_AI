// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu hạn mức tải JD/CV mỗi ngày. Bản cài đặt thật
//   nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
export interface IntakeQuotaReservationResult {
  reserved: boolean;
  alreadyExists: boolean;
  used: number;
  limit: number;
}

export interface IntakeQuotaCommitResult {
  committed: boolean;
  alreadyCommitted: boolean;
}

export interface IIntakeQuotaRepository {
  reserve(
    userId: string,
    quotaDate: string,
    timezone: string,
    limit: number,
    idempotencyKey: string
  ): Promise<IntakeQuotaReservationResult>;

  commit(
    userId: string,
    quotaDate: string,
    idempotencyKey: string
  ): Promise<IntakeQuotaCommitResult>;

  release(
    userId: string,
    quotaDate: string,
    idempotencyKey: string
  ): Promise<boolean>;
}
