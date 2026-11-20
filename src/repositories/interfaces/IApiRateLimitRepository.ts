// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu bộ đếm giới hạn số lần gọi API (rate limit).
//   Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
export interface RateLimitConsumeResult {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
}

export interface IApiRateLimitRepository {
  consume(
    keyPrefix: string,
    limit: number,
    windowMs: number,
    now?: Date
  ): Promise<RateLimitConsumeResult>;
}