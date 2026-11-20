// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu nhật ký kiểm toán (ai đã làm gì, lúc nào).
//   Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { IAuditLog } from '../../models/audit-log.model';
import { IBaseRepository } from './IBaseRepository';

export interface IAuditRepository
  extends IBaseRepository<IAuditLog> {}