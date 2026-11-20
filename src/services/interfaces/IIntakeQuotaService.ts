// Tác dụng: Khai báo (interface) các hàm của service hạn mức tải JD/CV mỗi ngày. Dùng làm token để
//   inject qua DI.
export interface IntakeQuotaResult {
  reserved: boolean;
  alreadyExists: boolean;
  used: number;
  limit: number;
  remaining: number;
  quotaDate: string;
}

export interface IIntakeQuotaService {
  reserve(
    userId: string,
    idempotencyKey: string
  ): Promise<IntakeQuotaResult>;

  commit(
    userId: string,
    quotaDate: string,
    idempotencyKey: string
  ): Promise<boolean>;

  release(
    userId: string,
    quotaDate: string,
    idempotencyKey: string
  ): Promise<boolean>;
}
