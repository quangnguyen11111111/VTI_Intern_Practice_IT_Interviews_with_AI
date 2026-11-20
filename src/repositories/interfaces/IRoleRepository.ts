// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu vị trí công việc (Frontend, Backend, Tester,
//   ...). Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { IRole } from '../../models/role.model';
import { IBaseRepository } from './IBaseRepository';

export interface IRoleRepository extends IBaseRepository<IRole> {}
