import { injectable } from 'tsyringe';
import FitPolicy, { IFitPolicy } from '../models/FitPolicy';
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
