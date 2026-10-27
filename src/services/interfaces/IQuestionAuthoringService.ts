import { IQuestionBankItem } from '../../models/QuestionBankItem';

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
