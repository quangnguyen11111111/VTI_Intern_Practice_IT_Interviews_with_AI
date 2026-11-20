// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu cấp độ kinh nghiệm (Fresher, Junior, ...).
//   Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { ILevel } from '../../models/level.model';
import { IBaseRepository } from './IBaseRepository';

export interface ILevelRepository extends IBaseRepository<ILevel> {}
