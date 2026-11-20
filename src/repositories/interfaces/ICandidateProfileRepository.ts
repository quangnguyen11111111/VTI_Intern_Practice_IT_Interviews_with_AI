import { ICandidateProfile } from '../../models/candidate-profile.model';
import { IBaseRepository } from './IBaseRepository';

export interface UnmappedTermCount {
  term: string;
  count: number;
}

export interface ICandidateProfileRepository extends IBaseRepository<ICandidateProfile> {
  findByUserAndHash(userId: string, sourceHash: string): Promise<ICandidateProfile | null>;
  findActiveForUser(userId: string): Promise<ICandidateProfile[]>;
  deleteForUser(userId: string): Promise<void>;
  deleteById(id: string): Promise<void>;
  aggregateUnmappedTerms(): Promise<UnmappedTermCount[]>;
}
