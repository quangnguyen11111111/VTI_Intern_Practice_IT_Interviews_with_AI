// Tác dụng: `draftWithAI`: AI soạn nháp câu hỏi + followUps.
import { injectable, inject } from 'tsyringe';
import { ClientSession } from 'mongoose';
import { IQuestionAuthoringService, DraftWithAiParams } from '../interfaces/IQuestionAuthoringService';
import { IQuestionBankItemRepository } from '../../repositories/interfaces/IQuestionBankItemRepository';
import { IRoleRepository } from '../../repositories/interfaces/IRoleRepository';
import { ILevelRepository } from '../../repositories/interfaces/ILevelRepository';
import { ITechnologyRepository } from '../../repositories/interfaces/ITechnologyRepository';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { IAiProvider } from '../../domain/interview/types';
import { IAuditService } from '../interfaces/IAuditService';
import { draftQuestionsSafely, QuestionDraftItem } from '../ai/question-draft-prompt';
import { AppError } from '../../utils/AppError';
import { runAuditedMutation } from '../audit/audited-mutation';
import { IExpectedKeyPoint, IQuestionBankItem, IQuestionFollowUp } from '../../models/question-bank-item.model';

// v2.1: a PUBLISHED item needs >= 2 followUps (see P2-16). Drafts inherit coverage
// thresholds that decrease with follow-up order so the interview only escalates to
// a deeper probe once the candidate's answer coverage falls below each tier.
const FOLLOW_UP_THRESHOLDS = [0.5, 0.3, 0.15];

function toFollowUps(items: QuestionDraftItem['followUps']): IQuestionFollowUp[] {
  return items.map((item, index) => ({
    whenCoverageBelow: FOLLOW_UP_THRESHOLDS[index] ?? 0.1,
    questionRef: null,
    text: item.text,
  }));
}

function toExpectedKeyPoints(
  items: QuestionDraftItem['expectedKeyPoints'],
  codeToSkillId: Map<string, string>,
  itemSkillCodes: string[]
): IExpectedKeyPoint[] {
  // The AI reports key points without a per-point skill code; attribute each point to the
  // question's own primary skill so downstream coverage scoring has a skill to aggregate on.
  const primarySkillId = itemSkillCodes.map((c) => codeToSkillId.get(c)).find((id): id is string => Boolean(id)) ?? null;
  return items.map((point, index) => ({
    id: `KP-${index + 1}`,
    label: point.label,
    weight: point.weight,
    required: point.required,
    aliases: point.aliases,
    skillId: primarySkillId as any,
  }));
}

function generateCode(roleCode: string, levelCode: string, index: number): string {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
  return `Q-${roleCode}-${levelCode}-${suffix}-${index + 1}`.toUpperCase();
}

@injectable()
export class QuestionAuthoringService implements IQuestionAuthoringService {
  constructor(
    @inject('IQuestionBankItemRepository') private readonly questionBankItemRepository: IQuestionBankItemRepository,
    @inject('IRoleRepository') private readonly roleRepository: IRoleRepository,
    @inject('ILevelRepository') private readonly levelRepository: ILevelRepository,
    @inject('ITechnologyRepository') private readonly technologyRepository: ITechnologyRepository,
    @inject('ISkillNodeRepository') private readonly skillNodeRepository: ISkillNodeRepository,
    @inject('IAiProvider') private readonly aiProvider: IAiProvider,
    @inject('IAuditService') private readonly auditService: IAuditService
  ) {}

  async draftWithAI(params: DraftWithAiParams): Promise<IQuestionBankItem[]> {
    const roleCode = params.roleCode.trim().toUpperCase();
    const levelCode = params.levelCode.trim().toUpperCase();
    const skillCodes = Array.from(new Set(params.skillCodes.map((code) => code.trim().toUpperCase())));
    if (skillCodes.length === 0) {
      throw new AppError('Cần ít nhất một mã kỹ năng để soạn câu hỏi', 400, 'VALIDATION_ERROR');
    }

    const [role, level, skillNodes, technologies] = await Promise.all([
      this.roleRepository.findOne({ code: roleCode }),
      this.levelRepository.findOne({ code: levelCode }),
      this.skillNodeRepository.find({ code: { $in: skillCodes }, status: 'ACTIVE' }),
      this.technologyRepository.find({ code: { $in: skillCodes } }),
    ]);
    if (!role) throw new AppError('Vị trí ứng tuyển không tồn tại', 404, 'ROLE_NOT_FOUND');
    if (!level) throw new AppError('Cấp độ không tồn tại', 404, 'LEVEL_NOT_FOUND');

    const codeToSkillId = new Map(skillNodes.map((node) => [node.code, (node._id as any).toString()]));
    const missing = skillCodes.filter((code) => !codeToSkillId.has(code));
    if (missing.length > 0) {
      throw new AppError(`Mã kỹ năng không hợp lệ: ${missing.join(', ')}`, 400, 'SKILL_CODE_INVALID');
    }
    const codeToTechnologyId = new Map(technologies.map((tech) => [tech.code, (tech._id as any).toString()]));

    const { data: draftItems } = await draftQuestionsSafely(this.aiProvider, {
      roleName: role.name,
      levelName: level.name,
      allowedSkillCodes: skillCodes,
      count: params.count,
    });

    return runAuditedMutation(
      this.auditService,
      {
        actorId: params.actorId,
        resourceType: 'QUESTION_BANK_ITEM',
        action: 'CREATE_QUESTION_DRAFT',
        requestId: params.requestId,
      },
      async (session: ClientSession) => {
        const created: IQuestionBankItem[] = [];
        for (const [index, item] of draftItems.entries()) {
          const skillIds = item.skillCodes.map((code) => codeToSkillId.get(code)).filter((id): id is string => Boolean(id));
          const technologyIds = item.skillCodes
            .map((code) => codeToTechnologyId.get(code))
            .filter((id): id is string => Boolean(id));

          const doc = await this.questionBankItemRepository.create(
            {
              code: generateCode(roleCode, levelCode, index),
              content: item.content,
              roleIds: [role._id],
              levelIds: [level._id],
              technologyIds: technologyIds as any,
              skillIds: skillIds as any,
              difficulty: item.difficulty as 1 | 2 | 3 | 4 | 5,
              type: item.type,
              estimatedSeconds: item.estimatedSeconds,
              expectedKeyPoints: toExpectedKeyPoints(item.expectedKeyPoints, codeToSkillId, item.skillCodes) as any,
              followUps: toFollowUps(item.followUps) as any,
              mcqOptions: [],
              modelAnswer: item.modelAnswer,
              source: 'AI_DRAFT',
              status: 'DRAFT',
              createdBy: params.actorId as any,
            } as Partial<IQuestionBankItem>,
            session
          );
          created.push(doc);
        }
        return { value: created, targetId: (created[0]?._id as any)?.toString() };
      }
    );
  }
}
