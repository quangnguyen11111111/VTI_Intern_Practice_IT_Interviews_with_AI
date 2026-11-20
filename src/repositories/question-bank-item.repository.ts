// Tác dụng: Đọc/ghi MongoDB cho ngân hàng câu hỏi (tìm theo mã, trạng thái; lấy câu đã công bố để chọn
//   cho phiên).
import { injectable } from 'tsyringe';
import QuestionBankItem, { IQuestionBankItem, QuestionBankItemStatus } from '../models/question-bank-item.model';
import { BaseRepository } from './base.repository';
import { IPublishedCandidateFilter, IQuestionBankItemRepository } from './interfaces/IQuestionBankItemRepository';

@injectable()
export class QuestionBankItemRepository
  extends BaseRepository<IQuestionBankItem>
  implements IQuestionBankItemRepository
{
  constructor() {
    super(QuestionBankItem);
  }

  async findByCode(code: string): Promise<IQuestionBankItem | null> {
    return QuestionBankItem.findOne({ code: code.toUpperCase() }).exec();
  }

  async findByStatus(status: QuestionBankItemStatus): Promise<IQuestionBankItem[]> {
    return QuestionBankItem.find({ status }).sort({ updatedAt: -1 }).exec();
  }

  async findPublishedCandidates(filter: IPublishedCandidateFilter): Promise<IQuestionBankItem[]> {
    const query: Record<string, unknown> = { status: 'PUBLISHED' };

    if (filter.roleIds?.length) query.roleIds = { $in: filter.roleIds };
    if (filter.levelIds?.length) query.levelIds = { $in: filter.levelIds };
    if (filter.technologyIds?.length) query.technologyIds = { $in: filter.technologyIds };
    if (filter.skillIds?.length) query.skillIds = { $in: filter.skillIds };
    if (filter.types?.length) query.type = { $in: filter.types };

    return QuestionBankItem.find(query).exec();
  }
}
