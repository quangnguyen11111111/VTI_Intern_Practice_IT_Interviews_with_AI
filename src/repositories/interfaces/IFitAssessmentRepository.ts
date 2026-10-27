import { IFitAssessment } from '../../models/FitAssessment';
import { IBaseRepository } from './IBaseRepository';

export interface IFitAssessmentRepository extends IBaseRepository<IFitAssessment> {
  findByUserAndInputsHash(userId: string, inputsHash: string): Promise<IFitAssessment | null>;
  findOwned(id: string, userId: string): Promise<IFitAssessment | null>;
  deleteForUser(userId: string): Promise<void>;
  deleteByCandidateProfileId(candidateProfileId: string): Promise<void>;
  deleteByJobProfileId(jobProfileId: string): Promise<void>;
}
