// Tác dụng: Service nghiệp vụ interview-blueprint (getAllBlueprints, getBlueprintById,
//   createBlueprint, updateBlueprint, publishBlueprint, archiveBlueprint).
import { injectable, inject } from 'tsyringe';
import { IInterviewBlueprintService } from '../interfaces/IInterviewBlueprintService';
import { IInterviewBlueprintRepository } from '../../repositories/interfaces/IInterviewBlueprintRepository';
import { IAuditService } from '../interfaces/IAuditService';
import { AppError } from '../../utils/AppError';
import { runAuditedMutation } from '../audit/audited-mutation';

@injectable()
export class InterviewBlueprintService implements IInterviewBlueprintService {
  constructor(
    @inject('IInterviewBlueprintRepository') private blueprintRepository: IInterviewBlueprintRepository,
    @inject('IAuditService') private auditService: IAuditService
  ) {}

  async getAllBlueprints(query: any) {
    const { page = 1, limit = 20, status, roleId, levelId } = query;

    const filter: any = {};
    if (status) filter.status = status;
    if (roleId) filter.roleId = roleId;
    if (levelId) filter.levelId = levelId;

    const skip = (Number(page) - 1) * Number(limit);
    const [blueprints, total] = await Promise.all([
      this.blueprintRepository.find(filter, { skip, limit: Number(limit), sort: { updatedAt: -1 } }),
      this.blueprintRepository.count(filter),
    ]);

    return {
      blueprints,
      pagination: { total, page: Number(page), limit: Number(limit), totalPages: Math.ceil(total / Number(limit)) },
    };
  }

  async getBlueprintById(id: string) {
    const blueprint = await this.blueprintRepository.findById(id);
    if (!blueprint) throw new AppError('Blueprint không tồn tại', 404, 'BLUEPRINT_NOT_FOUND');
    return blueprint;
  }

  async createBlueprint(data: any, actorId: string, requestId: string) {
    return runAuditedMutation(
      this.auditService,
      { actorId, resourceType: 'INTERVIEW_BLUEPRINT', action: 'CREATE_BLUEPRINT', requestId },
      async (session) => {
        const value = await this.blueprintRepository.create(
          { ...data, status: data.status ?? 'DRAFT', createdBy: actorId } as any,
          session
        );
        return { value, targetId: value._id.toString() };
      }
    );
  }

  async updateBlueprint(id: string, data: any, actorId: string, requestId: string) {
    return runAuditedMutation(
      this.auditService,
      { actorId, targetId: id, resourceType: 'INTERVIEW_BLUEPRINT', action: 'UPDATE_BLUEPRINT', requestId },
      async (session) => {
        const value = await this.blueprintRepository.update(id, data, session);
        if (!value) throw new AppError('Blueprint không tồn tại', 404, 'BLUEPRINT_NOT_FOUND');
        return { value };
      }
    );
  }

  async publishBlueprint(id: string, actorId: string, requestId: string) {
    return runAuditedMutation(
      this.auditService,
      { actorId, targetId: id, resourceType: 'INTERVIEW_BLUEPRINT', action: 'PUBLISH_BLUEPRINT', requestId },
      async (session) => {
        const value = await this.blueprintRepository.update(id, { status: 'PUBLISHED' } as any, session);
        if (!value) throw new AppError('Blueprint không tồn tại', 404, 'BLUEPRINT_NOT_FOUND');
        return { value };
      }
    );
  }

  async archiveBlueprint(id: string, actorId: string, requestId: string) {
    return runAuditedMutation(
      this.auditService,
      { actorId, targetId: id, resourceType: 'INTERVIEW_BLUEPRINT', action: 'ARCHIVE_BLUEPRINT', requestId },
      async (session) => {
        const value = await this.blueprintRepository.update(id, { status: 'ARCHIVED' } as any, session);
        if (!value) throw new AppError('Blueprint không tồn tại', 404, 'BLUEPRINT_NOT_FOUND');
        return { value };
      }
    );
  }
}
