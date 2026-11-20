// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu bộ trọng số dùng để chấm độ phù hợp. Bản cài
//   đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { IFitPolicy } from '../../models/fit-policy.model';
import { IBaseRepository } from './IBaseRepository';

export interface IFitPolicyRepository extends IBaseRepository<IFitPolicy> {
  findPublished(): Promise<IFitPolicy | null>;
}
