import { inject, injectable } from 'tsyringe';
import mongoose from 'mongoose';
import { IQuestionBankItemRepository } from '../../repositories/interfaces/IQuestionBankItemRepository';
import { IInterviewBlueprintRepository } from '../../repositories/interfaces/IInterviewBlueprintRepository';
import { ICandidateProfileRepository } from '../../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { IInterviewBlueprint } from '../../models/InterviewBlueprint';
import { IQuestionBankItem } from '../../models/QuestionBankItem';
import { InterviewQuestionModel } from '../../models/InterviewQuestion';
import { InterviewSessionModel } from '../../models/InterviewSession';
import Level, { ILevel } from '../../models/level.model';
import { LEVEL_RANK } from '../fit/FitEngine';
import { QUESTION_COUNT } from '../../domain/interview/constants';
import { InterviewSetupPayload, IAiProvider } from '../../domain/interview/types';
import { generateThroughBoundary } from '../ai/prompt-security';
import { resolveGenerationSetup } from '../ai/job-security';
import { validateGeneratedQuestions } from '../ai/output-validation';
import { UserSkillProfileService } from './UserSkillProfileService';
import { CvGroundedQuestionBuilder, CvGroundedCvInput, CvGroundedInsightInput, SkillLabel } from './CvGroundedQuestionBuilder';
import type { CvInterviewInsights, JdInterviewInsights } from '../ai/extraction-prompt';

const BRIEFING_MAX_CHARS = 6000;

// Ghep interviewInsights cua JD + CV thanh van ban ngan gon cho prompt sinh cau hoi (tang AI draft).
export function buildInterviewBriefing(cv: CvInterviewInsights | null, jd: JdInterviewInsights | null): string | null {
  const lines: string[] = [];
  const list = (label: string, items: string[] | undefined) => {
    if (items && items.length > 0) lines.push(`${label}: ${items.join('; ')}`);
  };
  if (jd) {
    lines.push('# Vị trí tuyển dụng (JD)');
    if (jd.jobTitle) lines.push(`Chức danh: ${jd.jobTitle}${jd.seniority ? ` (${jd.seniority})` : ''}`);
    if (jd.summary) lines.push(`Tóm tắt: ${jd.summary}`);
    list('Bắt buộc', jd.mustHaveSkills);
    list('Ưu tiên', jd.niceToHaveSkills);
    list('Kiến thức nghiệp vụ', jd.domainKnowledge);
    list('Chủ đề cần đánh giá', jd.interviewFocusAreas.map((f) => `${f.topic} [${f.priority}]`));
  }
  if (cv) {
    lines.push('# Ứng viên (CV)');
    if (cv.currentTitle) lines.push(`Vị trí hiện tại: ${cv.currentTitle}${cv.seniority ? ` (${cv.seniority})` : ''}`);
    if (cv.summary) lines.push(`Tóm tắt: ${cv.summary}`);
    for (const h of cv.projectHighlights) {
      const parts = [h.name, h.technologies.length ? `công nghệ: ${h.technologies.join(', ')}` : '', h.challenges ? `thách thức: ${h.challenges}` : '']
        .filter(Boolean);
      lines.push(`Dự án: ${parts.join(' | ')}`);
    }
    list('Điểm cần xác minh', cv.gapsToVerify);
    list('Chủ đề nên đào sâu', cv.interviewFocusAreas.map((f) => `${f.topic} [${f.priority}]`));
  }
  if (lines.length === 0) return null;
  return lines.join('\n').slice(0, BRIEFING_MAX_CHARS);
}
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { mapLegacyDifficulty } from './difficulty-mapping';
import {
  DEFAULT_PRIORITY_WEIGHTS,
  SelectionClassificationContext,
  SelectionResult,
  SelectionWarning,
  ZERO_SELECTION_USAGE,
  emptyClassificationContext,
} from './types';
import { EngineCandidate, SlotSpec, buildSlotPlan, runGreedySelection, attemptFillSlots, computeScoredCandidates } from './SelectionEngine';

const HEX24 = /^[a-f0-9]{24}$/i;
const AI_OPERATION = 'GENERATE_QUESTIONS';

function asObjectIdOrUndefined(value: string | undefined | null): string | undefined {
  return value && HEX24.test(value) ? value : undefined;
}

function defaultBlueprint(questionCount: number): Pick<
  IInterviewBlueprint,
  'questionCount' | 'difficultyMatrix' | 'typeQuota' | 'minTechCoverage' | 'recencyCooldownSessions' | 'probeBudget' | 'questionMix'
> {
  const base = Math.floor(questionCount / 3);
  const remainder = questionCount - base * 3;
  return {
    questionCount,
    difficultyMatrix: {
      1: 0,
      2: base + (remainder > 0 ? 1 : 0),
      3: base + (remainder > 1 ? 1 : 0),
      4: base,
      5: 0,
    } as IInterviewBlueprint['difficultyMatrix'],
    typeQuota: {},
    minTechCoverage: 0,
    recencyCooldownSessions: 3,
    probeBudget: questionCount,
    questionMix: null,
  };
}

function toEngineCandidate(item: IQuestionBankItem): EngineCandidate {
  return {
    bankItemId: (item._id as mongoose.Types.ObjectId).toString(),
    technologyIds: item.technologyIds.map((id) => id.toString()),
    skillIds: item.skillIds.map((id) => id.toString()),
    difficulty: item.difficulty,
    type: item.type,
    content: item.content,
    expectedKeyPoints: item.expectedKeyPoints.map((kp) => ({
      id: kp.id,
      label: kp.label,
      weight: kp.weight,
      required: kp.required,
      aliases: kp.aliases,
      skillId: kp.skillId ? kp.skillId.toString() : null,
    })),
    stats: {
      timesAsked: item.stats.timesAsked,
      discriminationIndex: item.stats.discriminationIndex,
      pValue: item.stats.pValue,
    },
  };
}

function averageDifficulty(slots: SlotSpec[]): number {
  if (slots.length === 0) return 3;
  return Math.round(slots.reduce((sum, s) => sum + s.targetDifficulty, 0) / slots.length);
}

@injectable()
export class QuestionSelectionService {
  constructor(
    @inject('IQuestionBankItemRepository') private readonly bankRepository: IQuestionBankItemRepository,
    @inject('IInterviewBlueprintRepository') private readonly blueprintRepository: IInterviewBlueprintRepository,
    @inject('ICandidateProfileRepository') private readonly candidateProfileRepository: ICandidateProfileRepository,
    @inject('IJobRequirementProfileRepository')
    private readonly jobRequirementProfileRepository: IJobRequirementProfileRepository,
    @inject('IFitAssessmentRepository') private readonly fitAssessmentRepository: IFitAssessmentRepository,
    @inject('ISkillNodeRepository') private readonly skillNodeRepository: ISkillNodeRepository,
    @inject(UserSkillProfileService) private readonly userSkillProfileService: UserSkillProfileService,
    @inject(CvGroundedQuestionBuilder) private readonly cvGroundedQuestionBuilder: CvGroundedQuestionBuilder,
    @inject(AiAvailabilityService) private readonly aiAvailabilityService: AiAvailabilityService,
    @inject('IAiProvider') private readonly aiProvider: IAiProvider
  ) {}

  async selectForSession(
    setupData: InterviewSetupPayload,
    userId: string,
    currentSessionId?: string
  ): Promise<SelectionResult> {
    const roleId = asObjectIdOrUndefined(setupData.jobPosition);
    const levelId = asObjectIdOrUndefined(setupData.level);
    const technologyIds = (setupData.techStacks ?? []).map(asObjectIdOrUndefined).filter((id): id is string => !!id);

    const blueprintDoc =
      roleId && levelId ? await this.blueprintRepository.findPublishedForRoleLevel(roleId, levelId) : null;
    const blueprint = blueprintDoc ?? defaultBlueprint(QUESTION_COUNT);
    const warnings: SelectionWarning[] = [];
    if (!blueprintDoc) {
      warnings.push({
        code: 'SELECTION_BLUEPRINT_FALLBACK',
        message: 'Không tìm thấy blueprint đã publish cho role/level này, dùng cấu hình mặc định.',
        audience: 'ADMIN',
      });
    }

    const { ctx, cvInput, briefing } = await this.loadClassificationContext(setupData, userId);

    const baseFilter = {
      roleIds: roleId ? [roleId] : undefined,
      levelIds: levelId ? [levelId] : undefined,
      technologyIds: technologyIds.length ? technologyIds : undefined,
    };
    const baseItems = await this.bankRepository.findPublishedCandidates(baseFilter);
    const baseCandidates = baseItems.map(toEngineCandidate);

    const allSkillIds = Array.from(new Set(baseCandidates.flatMap((c) => c.skillIds)));
    const weaknessMap = await this.userSkillProfileService.getWeaknessMap(userId, allSkillIds);
    const recencyMap = await this.buildRecencyMap(userId, blueprint.recencyCooldownSessions, currentSessionId);

    const weaknessMatchFor = (skillIds: string[]) => this.userSkillProfileService.weaknessMatchFor(skillIds, weaknessMap);
    const recencyPenaltyFor = (bankItemId: string) => recencyMap.get(bankItemId) ?? 0;

    const slotPlan = buildSlotPlan({
      questionCount: blueprint.questionCount,
      difficultyMatrix: blueprint.difficultyMatrix as unknown as Record<number, number>,
      typeQuota: blueprint.typeQuota,
      questionMix: blueprint.questionMix,
    });

    const engineResult = runGreedySelection(
      baseCandidates,
      slotPlan,
      ctx,
      weaknessMatchFor,
      recencyPenaltyFor,
      DEFAULT_PRIORITY_WEIGHTS
    );

    let picks = engineResult.picks;
    let unfilled = engineResult.unfilled;
    let fallbackTier = 0;
    let usage = ZERO_SELECTION_USAGE;
    const selectedIds = new Set(picks.map((p) => p.bankItemId).filter((id): id is string => !!id));
    const selectedSkillCounts = new Map<string, number>();
    for (const pick of picks) {
      for (const skillId of pick.skillIds) selectedSkillCounts.set(skillId, (selectedSkillCounts.get(skillId) ?? 0) + 1);
    }

    // Tang 1: noi bien do kho den +-2 tren cung pool da loc o B1.
    if (unfilled.length > 0) {
      fallbackTier = 1;
      const scored = computeScoredCandidates(baseCandidates, ctx, weaknessMatchFor, recencyPenaltyFor, DEFAULT_PRIORITY_WEIGHTS);
      const retry = attemptFillSlots(
        scored,
        unfilled,
        { diversityCap: Infinity, difficultyWindow: 2, typeStrict: false },
        selectedIds,
        selectedSkillCounts,
        DEFAULT_PRIORITY_WEIGHTS,
        {}
      );
      picks = [...picks, ...retry.picks];
      unfilled = retry.unfilled;
    }

    // Tang 2: bu bang CV_GROUNDED — sinh truc tiep tu CV, 0 token.
    if (unfilled.length > 0 && cvInput) {
      fallbackTier = 2;
      const skillNameById = await this.loadSkillLabels();
      const sources = this.cvGroundedQuestionBuilder.listSources(cvInput);
      const built = this.cvGroundedQuestionBuilder.build(
        sources,
        unfilled.length,
        averageDifficulty(unfilled),
        skillNameById,
        0
      );
      for (let i = 0; i < built.length && unfilled.length > 0; i += 1) {
        const slot = unfilled.shift()!;
        picks.push({ ...built[i], order: slot.index + 1 });
      }
    }

    // Tang 3: noi role/level lan can (bank ke) — cung tech, bac/level ke ben.
    if (unfilled.length > 0) {
      fallbackTier = 3;
      const adjacentLevelIds = await this.findAdjacentLevelIds(levelId);
      if (adjacentLevelIds.length > 0) {
        const adjacentItems = await this.bankRepository.findPublishedCandidates({
          levelIds: adjacentLevelIds,
          technologyIds: technologyIds.length ? technologyIds : undefined,
        });
        const adjacentCandidates = adjacentItems.map(toEngineCandidate).filter((c) => !selectedIds.has(c.bankItemId));
        const scored = computeScoredCandidates(adjacentCandidates, ctx, weaknessMatchFor, recencyPenaltyFor, DEFAULT_PRIORITY_WEIGHTS);
        const retry = attemptFillSlots(
          scored,
          unfilled,
          { diversityCap: Infinity, difficultyWindow: 1, typeStrict: false },
          selectedIds,
          selectedSkillCounts,
          DEFAULT_PRIORITY_WEIGHTS,
          {}
        );
        picks = [...picks, ...retry.picks];
        unfilled = retry.unfilled;
      }
    }

    // Tang 4: goi AI sinh AI_DRAFT, chi khi AiAvailabilityService bao AI con song. Di qua cung
    // boundary sanitize/validate nhu duong AI cu (prompt-security/output-validation) de khong
    // mo lai loi prompt injection / lo du lieu da duoc chan o do.
    if (unfilled.length > 0) {
      fallbackTier = 4;
      const aiAvailable = await this.aiAvailabilityService.isAvailable(AI_OPERATION);
      if (aiAvailable) {
        try {
          // Khi khong co JD tho, dua ban tom tat phong van (AI trich xuat tu CV/JD) lam ngu canh sinh cau hoi.
          const resolvedSetup = await resolveGenerationSetup(
            !setupData.jdText && briefing ? { ...setupData, jdText: briefing } : setupData
          );
          const providerResult = await generateThroughBoundary(this.aiProvider, resolvedSetup);
          const generated = validateGeneratedQuestions(providerResult.data);
          await this.aiAvailabilityService.recordSuccess(AI_OPERATION);
          usage = providerResult.audit;
          const mapped = generated.slice(0, unfilled.length).map((q, index) => {
            const slot = unfilled[index];
            return {
              bankItemId: null,
              order: slot.index + 1,
              content: q.content,
              difficulty: mapLegacyDifficulty(q.difficulty),
              type: 'THEORY' as const,
              skillIds: [],
              expectedKeyPoints: [],
              provenance: { source: 'AI_DRAFT' as const },
            };
          });
          picks.push(...mapped);
          unfilled = unfilled.slice(mapped.length);
        } catch (error) {
          await this.aiAvailabilityService.recordFailure(AI_OPERATION);
          warnings.push({
            code: 'SELECTION_AI_DRAFT_FAILED',
            message: 'AI draft fallback thất bại khi ngân hàng câu hỏi không đủ.',
            audience: 'ADMIN',
          });
        }
      }
    }

    // Tang 5: canh bao admin; neu van thieu, giam questionCount va bao ro cho user.
    if (unfilled.length > 0) {
      fallbackTier = 5;
      warnings.push({
        code: 'SELECTION_CAPACITY_EXHAUSTED',
        message: `Không đủ câu hỏi phù hợp cho ${unfilled.length} slot còn lại sau mọi tầng fallback.`,
        audience: 'ADMIN',
      });
      warnings.push({
        code: 'SELECTION_QUESTION_COUNT_REDUCED',
        message: `Phiên phỏng vấn chỉ có ${picks.length}/${blueprint.questionCount} câu hỏi do ngân hàng câu hỏi chưa đủ.`,
        audience: 'USER',
      });
    }

    this.checkTechCoverage(picks, baseCandidates, technologyIds, blueprint.minTechCoverage, warnings);

    const sorted = [...picks].sort((a, b) => a.difficulty - b.difficulty);
    const renumbered = sorted.map((question, index) => ({ ...question, order: index + 1 }));

    return {
      questions: renumbered,
      requestedCount: blueprint.questionCount,
      degraded: fallbackTier > 0,
      fallbackTier,
      warnings,
      usage,
    };
  }

  private async loadClassificationContext(
    setupData: InterviewSetupPayload,
    userId: string
  ): Promise<{ ctx: SelectionClassificationContext; cvInput: CvGroundedCvInput | null; briefing: string | null }> {
    const ctx = emptyClassificationContext();
    if (!setupData.fitAssessmentId) return { ctx, cvInput: null, briefing: null };

    const fitAssessment = await this.fitAssessmentRepository.findOwned(setupData.fitAssessmentId, userId);
    if (!fitAssessment) return { ctx, cvInput: null, briefing: null };

    const [cv, jd] = await Promise.all([
      this.candidateProfileRepository.findById(fitAssessment.candidateProfileId.toString()),
      this.jobRequirementProfileRepository.findById(fitAssessment.jobProfileId.toString()),
    ]);

    if (jd) {
      for (const requirement of jd.requirements) {
        for (const skillId of requirement.skillIds) {
          const id = skillId.toString();
          ctx.jdSkillIds.add(id);
          const existing = ctx.bestRequirementBySkillId.get(id);
          if (!existing || requirement.weight > existing.weight) {
            ctx.bestRequirementBySkillId.set(id, { id: requirement.id, weight: requirement.weight });
          }
        }
      }
    }

    if (cv) {
      for (const skill of cv.skills) ctx.cvSkillIds.add(skill.skillId.toString());
    }

    if (fitAssessment) {
      for (const item of fitAssessment.learningPlan) {
        const id = item.skillId.toString();
        const existing = ctx.fitGapBySkillId.get(id) ?? 0;
        if (item.gapScore > existing) ctx.fitGapBySkillId.set(id, item.gapScore);
      }
    }

    const cvInsights = cv?.interviewInsights ?? null;
    const jdInsights = jd?.interviewInsights ?? null;
    const insights: CvGroundedInsightInput | null =
      cvInsights || jdInsights
        ? {
            projectHighlights: (cvInsights?.projectHighlights ?? []).map((h) => ({
              name: h.name,
              technologies: h.technologies ?? [],
              challenges: h.challenges ?? null,
            })),
            focusAreas: [
              ...(jdInsights?.interviewFocusAreas ?? []).map((f) => ({ topic: f.topic, priority: f.priority, origin: 'JD' as const })),
              ...(cvInsights?.interviewFocusAreas ?? []).map((f) => ({ topic: f.topic, priority: f.priority, origin: 'CV' as const })),
            ],
            gapsToVerify: cvInsights?.gapsToVerify ?? [],
          }
        : null;

    const cvInput: CvGroundedCvInput | null = cv || insights
      ? {
          projects: (cv?.projects ?? []).map((p) => ({ title: p.title, summary: p.summary, skillIds: p.skillIds.map((id) => id.toString()) })),
          experiences: (cv?.experiences ?? []).map((e) => ({ title: e.title, company: e.company, skillIds: e.skillIds.map((id) => id.toString()) })),
          insights,
        }
      : null;

    return { ctx, cvInput, briefing: buildInterviewBriefing(cvInsights, jdInsights) };
  }

  private async loadSkillLabels(): Promise<Map<string, SkillLabel>> {
    const nodes = await this.skillNodeRepository.findAllActive();
    const map = new Map<string, SkillLabel>();
    for (const node of nodes) {
      map.set((node._id as mongoose.Types.ObjectId).toString(), { en: node.name.en, vi: node.name.vi });
    }
    return map;
  }

  private async buildRecencyMap(
    userId: string,
    cooldownSessions: number,
    currentSessionId?: string
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (cooldownSessions <= 0 || !mongoose.isValidObjectId(userId)) return map;

    const filter: Record<string, unknown> = { userId };
    if (currentSessionId) filter._id = { $ne: currentSessionId };
    const sessions = await InterviewSessionModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(cooldownSessions)
      .select('_id')
      .lean();
    if (sessions.length === 0) return map;

    const sessionIds = sessions.map((s) => s._id);
    const sessionIndexById = new Map(sessionIds.map((id, index) => [id.toString(), index]));
    const questions = await InterviewQuestionModel.find({ sessionId: { $in: sessionIds }, bankItemId: { $ne: null } })
      .select('sessionId bankItemId')
      .lean();

    for (const question of questions) {
      if (!question.bankItemId) continue;
      const bankItemId = question.bankItemId.toString();
      const sessionsAgo = sessionIndexById.get(question.sessionId.toString());
      if (sessionsAgo === undefined) continue;
      const penalty = Math.max(0, Math.min(1, 1 - sessionsAgo / cooldownSessions));
      const existing = map.get(bankItemId) ?? 0;
      if (penalty > existing) map.set(bankItemId, penalty);
    }
    return map;
  }

  private async findAdjacentLevelIds(levelId?: string): Promise<string[]> {
    if (!levelId) return [];
    const level = await Level.findById(levelId).lean<ILevel>();
    if (!level) return [];
    const rank = LEVEL_RANK[level.code];
    if (rank === undefined) return [];
    const neighborCodes = Object.entries(LEVEL_RANK)
      .filter(([, r]) => Math.abs(r - rank) === 1)
      .map(([code]) => code);
    if (neighborCodes.length === 0) return [];
    const neighbors = await Level.find({ code: { $in: neighborCodes } }).select('_id').lean();
    return neighbors.map((n) => (n._id as mongoose.Types.ObjectId).toString());
  }

  private checkTechCoverage(
    picks: SelectionResult['questions'],
    baseCandidates: EngineCandidate[],
    requestedTechnologyIds: string[],
    minTechCoverage: number,
    warnings: SelectionWarning[]
  ): void {
    if (requestedTechnologyIds.length === 0 || minTechCoverage <= 0) return;
    const byBankItemId = new Map(baseCandidates.map((c) => [c.bankItemId, c]));
    const covered = new Set<string>();
    for (const pick of picks) {
      if (!pick.bankItemId) continue;
      const candidate = byBankItemId.get(pick.bankItemId);
      candidate?.technologyIds.forEach((id) => covered.add(id));
    }
    const coverage = requestedTechnologyIds.filter((id) => covered.has(id)).length / requestedTechnologyIds.length;
    if (coverage < minTechCoverage) {
      warnings.push({
        code: 'SELECTION_TECH_COVERAGE_BELOW_TARGET',
        message: `Độ phủ công nghệ đạt ${(coverage * 100).toFixed(0)}%, dưới mục tiêu ${(minTechCoverage * 100).toFixed(0)}%.`,
        audience: 'ADMIN',
      });
    }
  }
}
