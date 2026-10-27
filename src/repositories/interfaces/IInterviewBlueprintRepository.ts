import { IInterviewBlueprint } from '../../models/InterviewBlueprint';
import { IBaseRepository } from './IBaseRepository';

export interface IInterviewBlueprintRepository extends IBaseRepository<IInterviewBlueprint> {
  findPublishedForRoleLevel(roleId: string, levelId: string): Promise<IInterviewBlueprint | null>;
  findPublished(): Promise<IInterviewBlueprint[]>;
}
