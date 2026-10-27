import { IFitPolicy } from '../../models/FitPolicy';
import { IBaseRepository } from './IBaseRepository';

export interface IFitPolicyRepository extends IBaseRepository<IFitPolicy> {
  findPublished(): Promise<IFitPolicy | null>;
}
