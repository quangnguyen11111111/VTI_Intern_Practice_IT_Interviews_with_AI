import { IInterviewBlueprint } from '../../models/interview-blueprint.model';
import { IBaseRepository } from './IBaseRepository';

export interface IInterviewBlueprintRepository extends IBaseRepository<IInterviewBlueprint> {
  findPublishedForRoleLevel(roleId: string, levelId: string): Promise<IInterviewBlueprint | null>;
  findPublished(): Promise<IInterviewBlueprint[]>;
}
