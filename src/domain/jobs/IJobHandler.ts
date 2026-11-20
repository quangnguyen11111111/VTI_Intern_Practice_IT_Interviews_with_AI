// Tác dụng: Interface cho một job chạy nền (tên job + hàm xử lý).
export interface IJobHandler<T = any> {
  readonly name: string;
  handle(data: T): Promise<void>;
}
