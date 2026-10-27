import { injectable } from 'tsyringe';
import FitAssessment, { IFitAssessment } from '../models/FitAssessment';
import { BaseRepository } from './base.repository';
import { IFitAssessmentRepository } from './interfaces/IFitAssessmentRepository';

@injectable()
export class FitAssessmentRepository extends BaseRepository<IFitAssessment> implements IFitAssessmentRepository {
  constructor() {
    super(FitAssessment);
  }

  async findByUserAndInputsHash(userId: string, inputsHash: string): Promise<IFitAssessment | null> {
    return FitAssessment.findOne({ userId, inputsHash }).exec();
  }

  /**
   * Populated with SkillNode `name` so the frontend can render human-readable
   * skill labels for breakdown matches, extra strengths and the learning plan
   * without a separate skill-taxonomy lookup call.
   */
  async findOwned(id: string, userId: string): Promise<IFitAssessment | null> {
    return FitAssessment.findOne({ _id: id, userId })
      .populate('breakdown.matchedSkillId', 'name')
      .populate('extraStrengths', 'name')
      .populate('learningPlan.skillId', 'name')
      .exec();
  }

  async deleteForUser(userId: string): Promise<void> {
    await FitAssessment.deleteMany({ userId }).exec();
  }

  async deleteByCandidateProfileId(candidateProfileId: string): Promise<void> {
    await FitAssessment.deleteMany({ candidateProfileId }).exec();
  }

  async deleteByJobProfileId(jobProfileId: string): Promise<void> {
    await FitAssessment.deleteMany({ jobProfileId }).exec();
  }
}
