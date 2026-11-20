// Tác dụng: Khai báo (interface) các hàm của service thêm/sửa/xoá/duyệt câu hỏi trong ngân hàng câu
//   hỏi. Dùng làm token để inject qua DI.
import { IQuestionBankItem } from '../../models/question-bank-item.model';

export interface IQuestionBankListQuery {
  page?: number;
  limit?: number;
  status?: string;
  type?: string;
  roleId?: string;
  levelId?: string;
  technologyId?: string;
  skillId?: string;
  search?: string;
}

export interface IQuestionBankListResult {
  items: IQuestionBankItem[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export interface IQuestionBankAdminService {
  list(query: IQuestionBankListQuery): Promise<IQuestionBankListResult>;
  getById(id: string): Promise<IQuestionBankItem>;
  create(data: Partial<IQuestionBankItem>, actorId: string, requestId: string): Promise<IQuestionBankItem>;
  update(id: string, data: Partial<IQuestionBankItem>, actorId: string, requestId: string): Promise<IQuestionBankItem>;
  publish(id: string, actorId: string, requestId: string): Promise<IQuestionBankItem>;
  retire(id: string, actorId: string, requestId: string): Promise<IQuestionBankItem>;
}
