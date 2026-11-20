// Tác dụng: Tương tự cho JobRequirementProfile.
import { injectable } from 'tsyringe';
import JobRequirementProfile, { IJobRequirementProfile } from '../models/job-requirement-profile.model';
import { BaseRepository } from './base.repository';
import { IJobRequirementProfileRepository, UnmappedTermCount } from './interfaces/IJobRequirementProfileRepository';

@injectable()
export class JobRequirementProfileRepository
  extends BaseRepository<IJobRequirementProfile>
  implements IJobRequirementProfileRepository
{
  constructor() {
    super(JobRequirementProfile);
  }

  async findByUserAndHash(userId: string, sourceHash: string): Promise<IJobRequirementProfile | null> {
    return JobRequirementProfile.findOne({ userId, sourceHash, status: 'ACTIVE' }).exec();
  }

  async findActiveForUser(userId: string): Promise<IJobRequirementProfile[]> {
    return JobRequirementProfile.find({ userId, status: 'ACTIVE' }).sort({ updatedAt: -1 }).exec();
  }

  async deleteForUser(userId: string): Promise<void> {
    await JobRequirementProfile.deleteMany({ userId }).exec();
  }

  async deleteById(id: string): Promise<void> {
    await JobRequirementProfile.deleteOne({ _id: id }).exec();
  }

  async aggregateUnmappedTerms(): Promise<UnmappedTermCount[]> {
    const rows = await JobRequirementProfile.aggregate([
      { $match: { status: 'ACTIVE', unmappedTerms: { $exists: true, $ne: [] } } },
      { $unwind: '$unmappedTerms' },
      { $group: { _id: '$unmappedTerms', count: { $sum: 1 } } },
      { $project: { _id: 0, term: '$_id', count: 1 } },
    ]).exec();
    return rows as UnmappedTermCount[];
  }
}
