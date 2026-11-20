// Tác dụng: CRUD/publish/retire câu hỏi ngân hàng; câu PUBLISHED phải có ≥ 2 followUps.
import { injectable, inject } from 'tsyringe';
import { ClientSession } from 'mongoose';
import {
  IQuestionBankAdminService,
  IQuestionBankListQuery,
  IQuestionBankListResult,
} from '../interfaces/IQuestionBankAdminService';
import { IQuestionBankItemRepository } from '../../repositories/interfaces/IQuestionBankItemRepository';
import { IAuditService } from '../interfaces/IAuditService';
import { AppError } from '../../utils/AppError';
import { runAuditedMutation } from '../audit/audited-mutation';
import { IQuestionBankItem } from '../../models/question-bank-item.model';

const KEY_POINT_WEIGHT_EPSILON = 0.01;

function generateManualCode(): string {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
  return `Q-MANUAL-${suffix}`;
}

function withKeyPointIds(data: Partial<IQuestionBankItem>): Partial<IQuestionBankItem> {
  if (!data.expectedKeyPoints) return data;
  return {
    ...data,
    expectedKeyPoints: data.expectedKeyPoints.map((point, index) => ({
      ...point,
      id: point.id && point.id.length > 0 ? point.id : `KP-${index + 1}`,
    })),
  };
}

// v2.1: a PUBLISHED item must carry >= 2 followUps, otherwise P4's "follow-up 0 token"
// path has nothing to serve and silently falls back to a full AI probe call, which
// blows the token budget the product already committed to. Enforced here, not just at seed time.
const MIN_PUBLISHED_FOLLOW_UPS = 2;

@injectable()
export class QuestionBankAdminService implements IQuestionBankAdminService {
  constructor(
    @inject('IQuestionBankItemRepository') private readonly questionBankItemRepository: IQuestionBankItemRepository,
    @inject('IAuditService') private readonly auditService: IAuditService
  ) {}

  async list(query: IQuestionBankListQuery): Promise<IQuestionBankListResult> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.type) filter.type = query.type;
    if (query.roleId) filter.roleIds = query.roleId;
    if (query.levelId) filter.levelIds = query.levelId;
    if (query.technologyId) filter.technologyIds = query.technologyId;
    if (query.skillId) filter.skillIds = query.skillId;
    if (query.search) {
      const term = query.search.trim();
      filter.$or = [
        { code: { $regex: term, $options: 'i' } },
        { 'content.en': { $regex: term, $options: 'i' } },
        { 'content.vi': { $regex: term, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.questionBankItemRepository.find(filter, { skip, limit, sort: { updatedAt: -1 } }),
      this.questionBankItemRepository.count(filter),
    ]);

    return { items, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getById(id: string): Promise<IQuestionBankItem> {
    const item = await this.questionBankItemRepository.findById(id);
    if (!item) throw new AppError('Câu hỏi không tồn tại', 404, 'QUESTION_BANK_ITEM_NOT_FOUND');
    return item;
  }

  async create(data: Partial<IQuestionBankItem>, actorId: string, requestId: string): Promise<IQuestionBankItem> {
    return runAuditedMutation(
      this.auditService,
      { actorId, resourceType: 'QUESTION_BANK_ITEM', action: 'UPDATE_QUESTION_BANK_ITEM', requestId },
      async (session: ClientSession) => {
        const created = await this.questionBankItemRepository.create(
          {
            ...withKeyPointIds(data),
            code: data.code && data.code.length > 0 ? data.code : generateManualCode(),
            source: 'CURATED',
            status: 'DRAFT',
            createdBy: actorId as any,
            version: 1,
          } as Partial<IQuestionBankItem>,
          session
        );
        return { value: created, targetId: (created._id as any).toString() };
      }
    );
  }

  async update(id: string, data: Partial<IQuestionBankItem>, actorId: string, requestId: string): Promise<IQuestionBankItem> {
    const existing = await this.questionBankItemRepository.findById(id);
    if (!existing) throw new AppError('Câu hỏi không tồn tại', 404, 'QUESTION_BANK_ITEM_NOT_FOUND');
    if (existing.status === 'PUBLISHED' || existing.status === 'RETIRED') {
      throw new AppError(
        'Chỉ có thể sửa câu hỏi ở trạng thái DRAFT hoặc IN_REVIEW — hãy retire và tạo bản mới nếu cần đổi nội dung đã publish',
        409,
        'QUESTION_BANK_ITEM_NOT_EDITABLE'
      );
    }

    return runAuditedMutation(
      this.auditService,
      { actorId, targetId: id, resourceType: 'QUESTION_BANK_ITEM', action: 'UPDATE_QUESTION_BANK_ITEM', requestId },
      async (session: ClientSession) => {
        const updated = await this.questionBankItemRepository.update(id, withKeyPointIds(data), session);
        if (!updated) throw new AppError('Câu hỏi không tồn tại', 404, 'QUESTION_BANK_ITEM_NOT_FOUND');
        return { value: updated };
      }
    );
  }

  async publish(id: string, actorId: string, requestId: string): Promise<IQuestionBankItem> {
    const existing = await this.questionBankItemRepository.findById(id);
    if (!existing) throw new AppError('Câu hỏi không tồn tại', 404, 'QUESTION_BANK_ITEM_NOT_FOUND');
    if (existing.status === 'RETIRED') {
      throw new AppError('Không thể publish câu hỏi đã RETIRED', 409, 'QUESTION_BANK_ITEM_RETIRED');
    }
    this.assertPublishInvariants(existing);

    return runAuditedMutation(
      this.auditService,
      { actorId, targetId: id, resourceType: 'QUESTION_BANK_ITEM', action: 'PUBLISH_QUESTION_BANK_ITEM', requestId },
      async (session: ClientSession) => {
        const updated = await this.questionBankItemRepository.update(
          id,
          { status: 'PUBLISHED', reviewedBy: actorId as any, reviewedAt: new Date() } as Partial<IQuestionBankItem>,
          session
        );
        if (!updated) throw new AppError('Câu hỏi không tồn tại', 404, 'QUESTION_BANK_ITEM_NOT_FOUND');
        return { value: updated };
      }
    );
  }

  async retire(id: string, actorId: string, requestId: string): Promise<IQuestionBankItem> {
    const existing = await this.questionBankItemRepository.findById(id);
    if (!existing) throw new AppError('Câu hỏi không tồn tại', 404, 'QUESTION_BANK_ITEM_NOT_FOUND');

    return runAuditedMutation(
      this.auditService,
      { actorId, targetId: id, resourceType: 'QUESTION_BANK_ITEM', action: 'RETIRE_QUESTION_BANK_ITEM', requestId },
      async (session: ClientSession) => {
        const updated = await this.questionBankItemRepository.update(
          id,
          { status: 'RETIRED' } as Partial<IQuestionBankItem>,
          session
        );
        if (!updated) throw new AppError('Câu hỏi không tồn tại', 404, 'QUESTION_BANK_ITEM_NOT_FOUND');
        return { value: updated };
      }
    );
  }

  private assertPublishInvariants(item: IQuestionBankItem): void {
    const weightSum = item.expectedKeyPoints.reduce((total, point) => total + point.weight, 0);
    if (item.expectedKeyPoints.length === 0 || Math.abs(weightSum - 1) > KEY_POINT_WEIGHT_EPSILON) {
      throw new AppError(
        `expectedKeyPoints phải có tổng weight = 1.0 trước khi publish (hiện tại = ${weightSum.toFixed(3)})`,
        400,
        'QUESTION_BANK_ITEM_KEY_POINTS_INVALID'
      );
    }
    if (item.followUps.length < MIN_PUBLISHED_FOLLOW_UPS) {
      throw new AppError(
        `Câu hỏi PUBLISHED cần >= ${MIN_PUBLISHED_FOLLOW_UPS} followUps (v2.1), hiện tại = ${item.followUps.length}`,
        400,
        'QUESTION_BANK_ITEM_FOLLOW_UPS_INSUFFICIENT'
      );
    }
  }
}
