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

  async updateSkillNode(id: string, data: any, actorId: string, requestId: string) {
    const payload = { ...data };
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
