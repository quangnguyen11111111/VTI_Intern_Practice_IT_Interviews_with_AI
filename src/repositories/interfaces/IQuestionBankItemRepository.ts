import { IQuestionBankItem, QuestionBankItemStatus } from '../../models/QuestionBankItem';
import { IBaseRepository } from './IBaseRepository';

export interface IPublishedCandidateFilter {
  roleIds?: string[];
  levelIds?: string[];
  technologyIds?: string[];
  skillIds?: string[];
}

export interface IQuestionBankItemRepository extends IBaseRepository<IQuestionBankItem> {
  findByCode(code: string): Promise<IQuestionBankItem | null>;
  findByStatus(status: QuestionBankItemStatus): Promise<IQuestionBankItem[]>;
  findPublishedCandidates(filter: IPublishedCandidateFilter): Promise<IQuestionBankItem[]>;
}
