// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu kết quả đánh giá độ phù hợp CV ↔ JD. Bản cài
//   đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { IFitAssessment } from '../../models/fit-assessment.model';
import { IBaseRepository } from './IBaseRepository';

export interface IFitAssessmentRepository extends IBaseRepository<IFitAssessment> {
  findByUserAndInputsHash(userId: string, inputsHash: string): Promise<IFitAssessment | null>;
  findOwned(id: string, userId: string): Promise<IFitAssessment | null>;
  /** Most recent assessment of this user against the JD, excluding one id (for before/after). */
  findLatestForJob(userId: string, jobProfileId: string, excludeId?: string): Promise<IFitAssessment | null>;
  deleteForUser(userId: string): Promise<void>;
  deleteByCandidateProfileId(candidateProfileId: string): Promise<void>;
  deleteByJobProfileId(jobProfileId: string): Promise<void>;
}
