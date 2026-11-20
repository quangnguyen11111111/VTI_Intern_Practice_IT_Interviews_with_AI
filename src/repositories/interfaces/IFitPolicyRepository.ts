import { IFitPolicy } from '../../models/fit-policy.model';
import { IBaseRepository } from './IBaseRepository';

export interface IFitPolicyRepository extends IBaseRepository<IFitPolicy> {
  findPublished(): Promise<IFitPolicy | null>;
}
