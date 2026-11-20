// Tác dụng: CandidateProfile: tìm theo user+hash (cache), list active, xoá, aggregate unmappedTerms;
//   populate tên SkillNode.
import { injectable } from 'tsyringe';
import CandidateProfile, { ICandidateProfile } from '../models/candidate-profile.model';
import { BaseRepository } from './base.repository';
import { ICandidateProfileRepository, UnmappedTermCount } from './interfaces/ICandidateProfileRepository';

@injectable()
export class CandidateProfileRepository
  extends BaseRepository<ICandidateProfile>
  implements ICandidateProfileRepository
{
  constructor() {
    super(CandidateProfile);
  }

  async findByUserAndHash(userId: string, sourceHash: string): Promise<ICandidateProfile | null> {
    return CandidateProfile.findOne({ userId, sourceHash, status: 'ACTIVE' }).exec();
  }

  /** Populated with SkillNode `name` so the FE can render skill labels without a separate lookup. */
  async findActiveForUser(userId: string): Promise<ICandidateProfile[]> {
    return CandidateProfile.find({ userId, status: 'ACTIVE' })
      .sort({ updatedAt: -1 })
      .populate('skills.skillId', 'name')
      .exec();
  }

  async deleteForUser(userId: string): Promise<void> {
    await CandidateProfile.deleteMany({ userId }).exec();
  }

  async deleteById(id: string): Promise<void> {
    await CandidateProfile.deleteOne({ _id: id }).exec();
  }

  async aggregateUnmappedTerms(): Promise<UnmappedTermCount[]> {
    const rows = await CandidateProfile.aggregate([
      { $match: { status: 'ACTIVE', unmappedTerms: { $exists: true, $ne: [] } } },
      { $unwind: '$unmappedTerms' },
      { $group: { _id: '$unmappedTerms', count: { $sum: 1 } } },
      { $project: { _id: 0, term: '$_id', count: 1 } },
    ]).exec();
    return rows as UnmappedTermCount[];
  }
}
