// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu hồ sơ ứng viên được bóc tách từ CV. Bản cài
//   đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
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
