// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu khung cấu trúc buổi phỏng vấn (blueprint).
//   Bản cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { IInterviewBlueprint } from '../../models/interview-blueprint.model';
import { IBaseRepository } from './IBaseRepository';

export interface IInterviewBlueprintRepository extends IBaseRepository<IInterviewBlueprint> {
  findPublishedForRoleLevel(roleId: string, levelId: string): Promise<IInterviewBlueprint | null>;
  findPublished(): Promise<IInterviewBlueprint[]>;
}
