import { IJobRequirementProfile } from '../../models/job-requirement-profile.model';
import { IBaseRepository } from './IBaseRepository';

export interface UnmappedTermCount {
  term: string;
  count: number;
}

export interface IJobRequirementProfileRepository extends IBaseRepository<IJobRequirementProfile> {
  findByUserAndHash(userId: string, sourceHash: string): Promise<IJobRequirementProfile | null>;
  findActiveForUser(userId: string): Promise<IJobRequirementProfile[]>;
  deleteForUser(userId: string): Promise<void>;
  deleteById(id: string): Promise<void>;
  aggregateUnmappedTerms(): Promise<UnmappedTermCount[]>;
}
