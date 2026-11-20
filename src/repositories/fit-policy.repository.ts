// Tác dụng: Đọc/ghi MongoDB cho bộ trọng số dùng để chấm độ phù hợp (cài đặt của interface tương ứng
//   trong repositories/interfaces/).
import { injectable } from 'tsyringe';
import FitPolicy, { IFitPolicy } from '../models/fit-policy.model';
import { BaseRepository } from './base.repository';
import { IFitPolicyRepository } from './interfaces/IFitPolicyRepository';

@injectable()
export class FitPolicyRepository extends BaseRepository<IFitPolicy> implements IFitPolicyRepository {
  constructor() {
    super(FitPolicy);
  }

  async findPublished(): Promise<IFitPolicy | null> {
    return FitPolicy.findOne({ status: 'PUBLISHED' }).sort({ version: -1 }).exec();
  }
}
