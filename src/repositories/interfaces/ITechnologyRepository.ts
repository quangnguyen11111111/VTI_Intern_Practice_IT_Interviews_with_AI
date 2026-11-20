// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu công nghệ (React, Node.js, ...). Bản cài đặt
//   thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { ITechnology } from '../../models/technology.model';
import { IBaseRepository } from './IBaseRepository';

export interface ITechnologyRepository extends IBaseRepository<ITechnology> {}
