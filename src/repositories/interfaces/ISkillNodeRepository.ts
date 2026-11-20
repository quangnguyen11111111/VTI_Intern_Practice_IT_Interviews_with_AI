// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu kỹ năng trong cây kỹ năng (taxonomy). Bản cài
//   đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { ISkillNode } from '../../models/skill-node.model';
import { IBaseRepository } from './IBaseRepository';

export interface ISkillNodeRepository extends IBaseRepository<ISkillNode> {
  findAllActive(): Promise<ISkillNode[]>;
  findByAliases(aliases: string[]): Promise<ISkillNode[]>;
  findByAliasAnyStatus(alias: string): Promise<ISkillNode | null>;
  findPendingReview(): Promise<ISkillNode[]>;
}
