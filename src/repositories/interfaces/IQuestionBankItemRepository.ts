// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu câu hỏi trong ngân hàng câu hỏi. Bản cài đặt
//   thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { IQuestionBankItem, QuestionBankItemStatus } from '../../models/question-bank-item.model';
import { IBaseRepository } from './IBaseRepository';

export interface IPublishedCandidateFilter {
  roleIds?: string[];
  levelIds?: string[];
  technologyIds?: string[];
  skillIds?: string[];
  // Loc theo loai cau (vd DISCOVERY cho cau mo dau cua phien hoi thoai).
  types?: string[];
}

export interface IQuestionBankItemRepository extends IBaseRepository<IQuestionBankItem> {
  findByCode(code: string): Promise<IQuestionBankItem | null>;
  findByStatus(status: QuestionBankItemStatus): Promise<IQuestionBankItem[]>;
  findPublishedCandidates(filter: IPublishedCandidateFilter): Promise<IQuestionBankItem[]>;
}
