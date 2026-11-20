// Tác dụng: Khai báo (interface) các hàm của service soạn nháp câu hỏi bằng AI cho ngân hàng câu hỏi.
//   Dùng làm token để inject qua DI.
import { IQuestionBankItem } from '../../models/question-bank-item.model';

export interface DraftWithAiParams {
  roleCode: string;
  levelCode: string;
  skillCodes: string[];
  count: number;
  actorId: string;
  requestId: string;
}

export interface IQuestionAuthoringService {
  draftWithAI(params: DraftWithAiParams): Promise<IQuestionBankItem[]>;
}
