// Tác dụng: Service nghiệp vụ skill-node (getAllSkillNodes, getSkillNodeById, updateSkillNode,
//   approveSkillNode).
import { injectable, inject } from 'tsyringe';
import { ISkillNodeService } from '../interfaces/ISkillNodeService';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { IAuditService } from '../interfaces/IAuditService';
import { AppError } from '../../utils/AppError';
import { runAuditedMutation } from '../audit/audited-mutation';
import { SkillNormalizer, normalize } from './SkillNormalizer';

@injectable()
export class SkillNodeService implements ISkillNodeService {
  constructor(
    @inject('ISkillNodeRepository') private skillNodeRepository: ISkillNodeRepository,
    @inject('IAuditService') private auditService: IAuditService,
    @inject(SkillNormalizer) private skillNormalizer: SkillNormalizer
  ) {}

  async getAllSkillNodes(query: any) {
    const { page = 1, limit = 20, status, kind, search } = query;

    const filter: any = {};
    if (status) filter.status = status;
    if (kind) filter.kind = kind;
    if (search) {
      const term = normalize(search) || search.trim().toLowerCase();
      filter.$or = [
        { code: { $regex: term, $options: 'i' } },
        { 'name.en': { $regex: term, $options: 'i' } },
        { 'name.vi': { $regex: term, $options: 'i' } },
        { aliases: { $regex: term, $options: 'i' } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [skillNodes, total] = await Promise.all([
      this.skillNodeRepository.find(filter, { skip, limit: Number(limit), sort: { proposedCount: -1, createdAt: -1 } }),
      this.skillNodeRepository.count(filter),
    ]);

    return {
      skillNodes,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    };
  }

  async getSkillNodeById(id: string) {
    const skillNode = await this.skillNodeRepository.findById(id);
    if (!skillNode) throw new AppError('SkillNode không tồn tại', 404, 'TAXONOMY_NOT_FOUND');
    return skillNode;
  }

  // SKILL-1: cây kỹ năng không được có vòng. Kỹ năng cha phải tồn tại, khác chính nó, và không phải con cháu
  // của nó (nếu không, FitAssessmentService.buildContext đi ngược lên cha sẽ lặp mãi trước khi có chặn).
  private async assertValidParent(id: string, parentId: string): Promise<void> {
    if (parentId === id) {
      throw new AppError('Kỹ năng không thể là cha của chính nó', 400, 'TAXONOMY_PARENT_CYCLE');
    }
    let cursor = await this.skillNodeRepository.findById(parentId);
    if (!cursor) throw new AppError('Kỹ năng cha không tồn tại', 400, 'TAXONOMY_PARENT_NOT_FOUND');

    // Đi ngược lên từ kỹ năng cha mới: gặp lại `id` nghĩa là `id` đang là tổ tiên của cha mới → tạo vòng.
    // `seen` chặn trường hợp dữ liệu cũ đã có vòng ở nhánh khác, để chính bước kiểm tra này không treo.
    const seen = new Set<string>();
    while (cursor) {
      const cursorId = String(cursor._id);
      if (seen.has(cursorId)) break;
      seen.add(cursorId);
      const nextId = cursor.parentId ? String(cursor.parentId) : null;
      if (!nextId) break;
      if (nextId === id) {
        throw new AppError('Kỹ năng cha đang là con cháu của kỹ năng này, sẽ tạo vòng', 400, 'TAXONOMY_PARENT_CYCLE');
      }
      cursor = await this.skillNodeRepository.findById(nextId);
    }
  }

  async updateSkillNode(id: string, data: any, actorId: string, requestId: string) {
    const payload = { ...data };
    if (payload.parentId) await this.assertValidParent(id, String(payload.parentId));
    if (Array.isArray(payload.aliases)) {
      payload.aliases = Array.from(new Set(payload.aliases.map((alias: string) => normalize(alias)).filter(Boolean)));
      if (payload.aliases.length === 0) {
        throw new AppError('Danh sách alias không hợp lệ sau khi chuẩn hoá', 400, 'VALIDATION_ERROR');
      }
    }

    const value = await runAuditedMutation(
      this.auditService,
      { actorId, targetId: id, resourceType: 'SKILL_NODE', action: 'UPDATE_SKILL_NODE', requestId },
      async (session) => {
        const updated = await this.skillNodeRepository.update(id, payload, session);
        if (!updated) throw new AppError('SkillNode không tồn tại', 404, 'TAXONOMY_NOT_FOUND');
        return { value: updated };
      }
    );

    this.skillNormalizer.invalidateCache();
    return value;
  }

  async approveSkillNode(id: string, actorId: string, requestId: string) {
    const value = await runAuditedMutation(
      this.auditService,
      { actorId, targetId: id, resourceType: 'SKILL_NODE', action: 'APPROVE_SKILL_NODE', requestId },
      async (session) => {
        const existing = await this.skillNodeRepository.findById(id);
        if (!existing) throw new AppError('SkillNode không tồn tại', 404, 'TAXONOMY_NOT_FOUND');
        if (existing.status !== 'PENDING_REVIEW') {
          throw new AppError('Chỉ có thể duyệt SkillNode đang ở trạng thái PENDING_REVIEW', 400, 'TAXONOMY_NOT_PENDING');
        }
        const updated = await this.skillNodeRepository.update(
          id,
          { status: 'ACTIVE', reviewedBy: actorId, reviewedAt: new Date() } as any,
          session
        );
        if (!updated) throw new AppError('SkillNode không tồn tại', 404, 'TAXONOMY_NOT_FOUND');
        return { value: updated };
      }
    );

    this.skillNormalizer.invalidateCache();
    return value;
  }
}
