import { ISkillNode } from '../../models/skill-node.model';
import { IBaseRepository } from './IBaseRepository';

export interface ISkillNodeRepository extends IBaseRepository<ISkillNode> {
  findAllActive(): Promise<ISkillNode[]>;
  findByAliases(aliases: string[]): Promise<ISkillNode[]>;
  findByAliasAnyStatus(alias: string): Promise<ISkillNode | null>;
  findPendingReview(): Promise<ISkillNode[]>;
}
