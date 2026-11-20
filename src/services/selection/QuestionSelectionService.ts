// Tác dụng: Chọn câu hỏi cho phiên: `selectForSession` (lọc ngân hàng theo role/level/tech/skill,
//   blueprint, tầng fallback B1–B6: bank → CV-grounded → AI draft), phiên JD+CV,
//   `pickAdaptiveBankQuestion`, `loadBankFollowUps`.
import { inject, injectable } from 'tsyringe';
import mongoose from 'mongoose';
import { IQuestionBankItemRepository } from '../../repositories/interfaces/IQuestionBankItemRepository';
import { IInterviewBlueprintRepository } from '../../repositories/interfaces/IInterviewBlueprintRepository';
import { ICandidateProfileRepository } from '../../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { IInterviewBlueprint } from '../../models/interview-blueprint.model';
import { IQuestionBankItem } from '../../models/question-bank-item.model';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import { InterviewSessionModel } from '../../models/interview-session.model';
import Level, { ILevel } from '../../models/level.model';
import { LEVEL_RANK } from '../fit/FitEngine';
import { MAIN_QUESTION_COUNT, QUESTION_COUNT } from '../../domain/interview/constants';
import type { ConversationSkillSignal } from '../../domain/interview/conversation';
import QuestionBankItem from '../../models/question-bank-item.model';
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
  ConversationSlotSeed,
  DEFAULT_PRIORITY_WEIGHTS,
  SelectionClassificationContext,
  SelectionOptions,
  SelectionResult,
  SelectionWarning,
  ZERO_SELECTION_USAGE,
  emptyClassificationContext,
} from './types';
import {
  EngineCandidate,
  EngineSignals,
  ScoredCandidate,
  SlotSpec,
  buildSlotPlan,
  runGreedySelection,
  attemptFillSlots,
  computeScoredCandidates,
} from './SelectionEngine';
import { InterviewPhase, QuestionSource, SelectedQuestion } from './types';
import { PlannedSlot, buildInterviewPlan, difficultyForSeniority } from './InterviewPlanBuilder';
import { PersonalizePhase, personalizeQuestionsSafely } from '../ai/interview-personalize-prompt';
import { IFitAssessment } from '../../models/fit-assessment.model';
import { ICandidateProfile } from '../../models/candidate-profile.model';
import { IJobRequirement, IJobRequirementProfile } from '../../models/job-requirement-profile.model';
import { QuestionBankItemType } from '../../models/question-bank-item.model';
import { InterviewPracticeMode } from '../../domain/interview/types';

const HEX24 = /^[a-f0-9]{24}$/i;
const AI_OPERATION = 'GENERATE_QUESTIONS';

interface LoadedContext {
  ctx: SelectionClassificationContext;
  cvInput: CvGroundedCvInput | null;
  briefing: string | null;
  fitAssessment: IFitAssessment | null;
  cv: ICandidateProfile | null;
  jd: IJobRequirementProfile | null;
}

interface PersonalizedSlotSpec {
  slot: PlannedSlot;
  source: QuestionSource;
  focus: { title: string; detail?: string | null; skillLabel?: string | null } | null;
  contextLabel: { en: string; vi: string } | null;
  requirementId?: string;
  cvProjectIndex?: number;
}

const NECESSITY_RANK = { MUST: 0, NICE: 1, PLUS: 2 } as const;
const PRIORITY_ORDER = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;
const SCENARIO_TYPES: QuestionBankItemType[] = ['SCENARIO', 'SYSTEM_DESIGN'];
const LABEL_MAX = 80;

function shortLabel(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > LABEL_MAX ? `${clean.slice(0, LABEL_MAX - 1)}…` : clean;
}

function jdRequirementLabel(rawLabel: string): { en: string; vi: string } {
  return { en: shortLabel(`JD requirement: ${rawLabel}`), vi: shortLabel(`Yêu cầu JD: ${rawLabel}`) };
}

function projectLabel(name: string): { en: string; vi: string } {
  return { en: shortLabel(`Project: ${name}`), vi: shortLabel(`Dự án: ${name}`) };
}

// Ngu canh cho AI ca nhan hoa: ban tom tat insights + yeu cau/trach nhiem JD + du an CV (khong du lieu ca nhan).
export function buildPersonalizeBriefing(
  insightsBriefing: string | null,
  jd: Pick<IJobRequirementProfile, 'requirements' | 'responsibilities'> | null,
  cv: Pick<ICandidateProfile, 'projects'> | null
): string | null {
  const lines: string[] = [];
  if (insightsBriefing) lines.push(insightsBriefing);
  const requirements = [...(jd?.requirements ?? [])]
    .sort((a, b) => NECESSITY_RANK[a.necessity] - NECESSITY_RANK[b.necessity])
    .slice(0, 12)
    .map((r) => `- [${r.necessity}] ${r.rawLabel}`);
  if (requirements.length) lines.push('# Yêu cầu JD', ...requirements);
  const responsibilities = (jd?.responsibilities ?? []).slice(0, 8).map((r) => `- ${r}`);
  if (responsibilities.length) lines.push('# Trách nhiệm công việc', ...responsibilities);
  if (!insightsBriefing) {
    const projects = (cv?.projects ?? []).slice(0, 5).map((p) => `- ${p.title}${p.summary ? `: ${p.summary}` : ''}`);
    if (projects.length) lines.push('# Dự án trong CV', ...projects);
  }
  if (lines.length === 0) return null;
  return lines.join('\n').slice(0, 8000);
}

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

type BlueprintShape = ReturnType<typeof defaultBlueprint>;

// Cham diem/submit bat buoc dung QUESTION_COUNT cau, nen blueprint co questionCount khac (vd seed 8 cau)
// duoc co gian ty le difficultyMatrix/typeQuota ve dung QUESTION_COUNT (lam tron theo phan du lon nhat).
export function fitBlueprintToQuestionCount(blueprint: BlueprintShape, questionCount: number): BlueprintShape {
  if (blueprint.questionCount === questionCount) return blueprint;
  const scale = <K extends string | number>(counts: Partial<Record<K, number>>): Partial<Record<K, number>> => {
    const entries = Object.entries(counts) as [K, number][];
    const total = entries.reduce((sum, [, c]) => sum + (c ?? 0), 0);
    if (total === 0) return {};
    const target = Math.min(questionCount, Math.round((total / blueprint.questionCount) * questionCount));
    const raw = entries.map(([key, c]) => ({ key, exact: ((c ?? 0) / total) * target }));
    const result = new Map(raw.map((r) => [r.key, Math.floor(r.exact)]));
    let allocated = [...result.values()].reduce((a, b) => a + b, 0);
    for (const r of [...raw].sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
      if (allocated >= target) break;
      result.set(r.key, (result.get(r.key) ?? 0) + 1);
      allocated += 1;
    }
    return Object.fromEntries(result) as Partial<Record<K, number>>;
  };
  return {
    ...blueprint,
    questionCount,
    difficultyMatrix: scale(blueprint.difficultyMatrix as unknown as Record<number, number>) as unknown as IInterviewBlueprint['difficultyMatrix'],
    typeQuota: scale(blueprint.typeQuota as Record<string, number>) as IInterviewBlueprint['typeQuota'],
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

export interface AdaptivePickSlot {
  index: number;
  phase: InterviewPhase | null;
  targetSource: QuestionSource | null;
  // Do kho da dieu chinh theo cau tra loi truoc (1-5).
  targetDifficulty: number;
  preferredTypes: QuestionBankItemType[];
}

export interface AdaptivePickInput {
  setupData: InterviewSetupPayload;
  userId: string;
  sessionId: string;
  slot: AdaptivePickSlot;
  // Cau kho da hoi trong phien (khong hoi lai).
  excludeBankItemIds: string[];
  // Ky nang cua cac cau da hoi (giam lap chu de).
  askedSkillIds: string[];
  skillSignals: ConversationSkillSignal[];
}

// Chon 1 cau cho 1 o, noi long dan: dung nguon+loai uu tien -> cung nguon -> lien quan JD/CV -> tat ca;
// moi tang thu bien do kho +-1 roi +-2. Dung tin hieu ky nang (CONFIRMED/INFLATED) khi cham diem ung vien.
function fillOneSlot(
  scored: ScoredCandidate[],
  slot: AdaptivePickSlot,
  skillCounts: Map<string, number>,
  signals: EngineSignals
): SelectedQuestion | null {
  if (scored.length === 0) return null;
  const spec: SlotSpec = { index: slot.index, targetDifficulty: slot.targetDifficulty, targetSource: slot.targetSource ?? undefined };
  const bySource = slot.targetSource ? scored.filter((c) => c.source === slot.targetSource) : scored;
  const related = scored.filter((c) => c.source !== 'GENERIC');
  const tiers = [bySource, related, scored];
  for (const tier of tiers) {
    const typed = slot.preferredTypes.length ? tier.filter((c) => slot.preferredTypes.includes(c.item.type)) : tier;
    for (const pool of typed === tier ? [tier] : [typed, tier]) {
      if (pool.length === 0) continue;
      for (const difficultyWindow of [1, 2]) {
        const attempt = attemptFillSlots(
          pool,
          [spec],
          { diversityCap: Infinity, difficultyWindow, typeStrict: false },
          new Set<string>(),
          new Map(skillCounts),
          DEFAULT_PRIORITY_WEIGHTS,
          signals
        );
        if (attempt.picks.length > 0) return attempt.picks[0];
      }
    }
  }
  return null;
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
    currentSessionId?: string,
    options: SelectionOptions = {}
  ): Promise<SelectionResult> {
    const conversation = options.conversation === true;
    const roleId = asObjectIdOrUndefined(setupData.jobPosition);
    const levelId = asObjectIdOrUndefined(setupData.level);
    const technologyIds = (setupData.techStacks ?? []).map(asObjectIdOrUndefined).filter((id): id is string => !!id);

    const loaded = await this.loadClassificationContext(setupData, userId);
    const { ctx, cvInput, briefing } = loaded;
    const isJdCv = !!loaded.fitAssessment && !!(loaded.cv || loaded.jd);

    // Phien hoi thoai: 5 chu de chinh. Luong JD+CV da gom cau mo dau trong ke hoach; luong thu cong
    // lay 4 cau kho + 1 cau mo dau (DISCOVERY trong kho hoac mau).
    const questionCount = conversation ? (isJdCv ? MAIN_QUESTION_COUNT : MAIN_QUESTION_COUNT - 1) : QUESTION_COUNT;
    const blueprintDoc =
      roleId && levelId ? await this.blueprintRepository.findPublishedForRoleLevel(roleId, levelId) : null;
    const blueprint = fitBlueprintToQuestionCount(blueprintDoc ?? defaultBlueprint(questionCount), questionCount);
    const warnings: SelectionWarning[] = [];
    if (!blueprintDoc) {
      warnings.push({
        code: 'SELECTION_BLUEPRINT_FALLBACK',
        message: 'Không tìm thấy blueprint đã publish cho role/level này, dùng cấu hình mặc định.',
        audience: 'ADMIN',
      });
    }

    // Phien co JD+CV: lap ke hoach phong van mo phong (mo dau -> du an CV -> ky thuat JD -> tinh huong).
    if (isJdCv) {
      return this.selectJdCvSession({
        setupData,
        userId,
        currentSessionId,
        levelId,
        technologyIds,
        blueprint,
        warnings,
        conversation,
        loaded: { ...loaded, fitAssessment: loaded.fitAssessment! },
      });
    }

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

    if (conversation) {
      // Phien hoi thoai (luong thu cong): cau mo dau + cac chu de ky thuat tang dan do kho.
      // Cau kho chi la du phong: cau thuc te duoc chon lai tai tung luot theo cau tra loi truoc.
      const opening = await this.buildManualOpening({
        roleId,
        levelId,
        userId,
        currentSessionId,
        cooldownSessions: blueprint.recencyCooldownSessions,
        averageDifficulty: averageDifficulty(slotPlan),
      });
      const questions = [opening, ...sorted].map((question, index) => ({ ...question, order: index + 1 }));
      const slots: ConversationSlotSeed[] = [
        { phase: 'OPENING', fill: 'PERSONALIZED', targetSource: null, targetDifficulty: opening.difficulty, preferredTypes: [] },
        ...sorted.map((question): ConversationSlotSeed => ({
          phase: null,
          fill: question.bankItemId ? 'BANK' : 'PERSONALIZED',
          targetSource: question.bankItemId ? question.provenance.source : null,
          targetDifficulty: question.difficulty,
          preferredTypes: [],
        })),
      ];
      return {
        questions,
        slots,
        requestedCount: blueprint.questionCount + 1,
        degraded: fallbackTier > 0,
        fallbackTier,
        warnings,
        usage,
      };
    }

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

  // Cau mo dau cho luong thu cong: uu tien cau DISCOVERY trong kho (it hoi gan day nhat), khong co thi mau. 0 token.
  private async buildManualOpening(params: {
    roleId?: string;
    levelId?: string;
    userId: string;
    currentSessionId?: string;
    cooldownSessions: number;
    averageDifficulty: number;
  }): Promise<SelectedQuestion> {
    const items = await this.bankRepository.findPublishedCandidates({
      roleIds: params.roleId ? [params.roleId] : undefined,
      levelIds: params.levelId ? [params.levelId] : undefined,
      types: ['DISCOVERY'],
    });
    if (items.length > 0) {
      const recency = await this.buildRecencyMap(params.userId, Math.max(params.cooldownSessions, 3), params.currentSessionId);
      const ranked = items
        .map(toEngineCandidate)
        .sort(
          (a, b) =>
            (recency.get(a.bankItemId) ?? 0) - (recency.get(b.bankItemId) ?? 0) ||
            a.stats.timesAsked - b.stats.timesAsked ||
            a.bankItemId.localeCompare(b.bankItemId)
        );
      const pick = ranked[0];
      return {
        bankItemId: pick.bankItemId,
        order: 1,
        content: pick.content,
        difficulty: pick.difficulty,
        type: pick.type,
        skillIds: pick.skillIds,
        expectedKeyPoints: pick.expectedKeyPoints,
        provenance: { source: 'GENERIC', contextLabel: { en: 'Self-introduction', vi: 'Giới thiệu bản thân' } },
        phase: 'OPENING',
      };
    }
    return this.cvGroundedQuestionBuilder.buildPhaseFallback({
      phase: 'OPENING',
      order: 1,
      difficulty: Math.max(1, params.averageDifficulty - 1),
      source: 'GENERIC',
      jobTitle: null,
      focus: null,
      contextLabel: { en: 'Self-introduction', vi: 'Giới thiệu bản thân' },
    });
  }

  // Nhanh JD+CV: ke hoach phien theo giai doan; cau ky thuat lay tu kho loc theo ky nang JD, cau
  // mo dau/du an/tinh huong do AI ca nhan hoa trong MOT lan goi (that bai -> cau mau, 0 token).
  private async selectJdCvSession(params: {
    setupData: InterviewSetupPayload;
    userId: string;
    currentSessionId?: string;
    levelId?: string;
    technologyIds: string[];
    blueprint: BlueprintShape;
    warnings: SelectionWarning[];
    conversation?: boolean;
    loaded: LoadedContext & { fitAssessment: IFitAssessment };
  }): Promise<SelectionResult> {
    const { setupData, userId, currentSessionId, levelId, technologyIds, blueprint, warnings, loaded } = params;
    const conversation = params.conversation === true;
    const { ctx, cv, jd, fitAssessment } = loaded;
    const cvInsights = cv?.interviewInsights ?? null;
    const jdInsights = jd?.interviewInsights ?? null;
    const mode: InterviewPracticeMode = setupData.mode ?? fitAssessment.recommendedMode ?? 'TARGET';

    const levelDifficulty = await this.difficultyForLevel(levelId);
    const baseDifficulty =
      (mode === 'CALIBRATED' ? difficultyForSeniority(cvInsights?.seniority) : difficultyForSeniority(jdInsights?.seniority)) ??
      levelDifficulty ??
      3;

    const gapSkillIds = new Set<string>([...ctx.jdSkillIds].filter((id) => !ctx.cvSkillIds.has(id)));
    for (const [skillId, gap] of ctx.fitGapBySkillId) if (gap > 0 && ctx.jdSkillIds.has(skillId)) gapSkillIds.add(skillId);

    const cvProjects = cv?.projects ?? [];
    const cvExperiences = cv?.experiences ?? [];
    const highlights = cvInsights?.projectHighlights ?? [];
    const hasCvMaterial = highlights.length > 0 || cvProjects.length > 0 || cvExperiences.length > 0;

    const plan = buildInterviewPlan({
      mode,
      questionCount: blueprint.questionCount,
      baseDifficulty,
      hasCvMaterial,
      hasGapSkills: gapSkillIds.size > 0,
    });

    // --- Kho cau hoi: loc theo ky nang JD (∪ cong nghe da chon), khong rang buoc role.
    const levelIds = levelId ? [levelId] : undefined;
    const loadCandidates = async (levels?: string[]) => {
      const [bySkill, byTech] = await Promise.all([
        ctx.jdSkillIds.size > 0
          ? this.bankRepository.findPublishedCandidates({ levelIds: levels, skillIds: [...ctx.jdSkillIds] })
          : Promise.resolve([] as IQuestionBankItem[]),
        technologyIds.length > 0
          ? this.bankRepository.findPublishedCandidates({ levelIds: levels, technologyIds })
          : Promise.resolve([] as IQuestionBankItem[]),
      ]);
      const byId = new Map<string, EngineCandidate>();
      for (const item of [...bySkill, ...byTech]) {
        const candidate = toEngineCandidate(item);
        byId.set(candidate.bankItemId, candidate);
      }
      return [...byId.values()];
    };
    const baseCandidates = await loadCandidates(levelIds);
    const allSkillIds = Array.from(new Set(baseCandidates.flatMap((c) => c.skillIds)));
    const weaknessMap = await this.userSkillProfileService.getWeaknessMap(userId, allSkillIds);
    const recencyMap = await this.buildRecencyMap(userId, blueprint.recencyCooldownSessions, currentSessionId);
    const weaknessMatchFor = (skillIds: string[]) => this.userSkillProfileService.weaknessMatchFor(skillIds, weaknessMap);
    const recencyPenaltyFor = (bankItemId: string) => recencyMap.get(bankItemId) ?? 0;
    const score = (candidates: EngineCandidate[]) =>
      computeScoredCandidates(candidates, ctx, weaknessMatchFor, recencyPenaltyFor, DEFAULT_PRIORITY_WEIGHTS);

    const skillNameById = await this.loadSkillLabels();
    const requirementById = new Map((jd?.requirements ?? []).map((r) => [r.id, r]));
    const selectedIds = new Set<string>();
    const selectedSkillCounts = new Map<string, number>();
    const usedRequirementIds = new Set<string>();
    const results = new Map<number, SelectedQuestion>();
    const toPersonalize: PlannedSlot[] = [];

    const tryFillFromBank = (slot: PlannedSlot, scored: ScoredCandidate[]): SelectedQuestion | null => {
      const spec: SlotSpec = { index: slot.index, targetDifficulty: slot.targetDifficulty, targetSource: slot.targetSource };
      const related = scored.filter((c) => c.source !== 'GENERIC');
      const tiers = [scored.filter((c) => c.source === slot.targetSource), related, scored];
      for (const tier of tiers) {
        const typed = slot.preferredTypes ? tier.filter((c) => slot.preferredTypes!.includes(c.item.type)) : tier;
        for (const pool of typed === tier ? [tier] : [typed, tier]) {
          for (const difficultyWindow of [1, 2]) {
            if (pool.length === 0) continue;
            const attempt = attemptFillSlots(
              pool,
              [spec],
              { diversityCap: Infinity, difficultyWindow, typeStrict: false },
              selectedIds,
              selectedSkillCounts,
              DEFAULT_PRIORITY_WEIGHTS,
              {}
            );
            if (attempt.picks.length > 0) return attempt.picks[0];
          }
        }
      }
      return null;
    };

    const bankLabelFor = (pick: SelectedQuestion): { en: string; vi: string } | undefined => {
      const requirement = pick.provenance.requirementId ? requirementById.get(pick.provenance.requirementId) : undefined;
      if (requirement) return jdRequirementLabel(requirement.rawLabel);
      const skillId = pick.skillIds.find((id) => ctx.jdSkillIds.has(id)) ?? pick.skillIds[0];
      const skill = skillId ? skillNameById.get(skillId) : undefined;
      return skill ? { en: shortLabel(`Skill: ${skill.en}`), vi: shortLabel(`Kỹ năng: ${skill.vi}`) } : undefined;
    };

    let adjacentScored: ScoredCandidate[] | null = null;
    let convertedBankSlots = 0;
    // O lay duoc tu kho (phien hoi thoai: se duoc chon lai luc toi luot).
    const bankFilledSlots = new Set<number>();
    const baseScored = score(baseCandidates);
    for (const slot of plan) {
      if (slot.fill !== 'BANK') {
        toPersonalize.push(slot);
        continue;
      }
      let pick = tryFillFromBank(slot, baseScored);
      if (!pick) {
        if (adjacentScored === null) {
          const adjacentLevelIds = await this.findAdjacentLevelIds(levelId);
          adjacentScored = adjacentLevelIds.length > 0 ? score(await loadCandidates(adjacentLevelIds)) : [];
        }
        pick = tryFillFromBank(slot, adjacentScored);
      }
      if (!pick) {
        convertedBankSlots += 1;
        toPersonalize.push({ ...slot, phase: slot.phase === 'SCENARIO' ? 'SCENARIO' : 'JD_TECHNICAL' });
        continue;
      }
      if (pick.provenance.requirementId) usedRequirementIds.add(pick.provenance.requirementId);
      bankFilledSlots.add(slot.index);
      const phase: InterviewPhase =
        slot.phase === 'SCENARIO' && !SCENARIO_TYPES.includes(pick.type) ? 'JD_TECHNICAL' : slot.phase;
      results.set(slot.index, {
        ...pick,
        phase,
        provenance: { ...pick.provenance, contextLabel: bankLabelFor(pick) },
      });
    }

    // --- Chu de cu the cho tung o ca nhan hoa.
    const jobTitle = jdInsights?.jobTitle ?? null;
    const usedHighlights = new Set<number>();
    const usedProjects = new Set<number>();
    const usedScenario = new Set<string>();
    const sortedRequirements = [...(jd?.requirements ?? [])]
      .filter((r) => r.category === 'TECH' || r.skillIds.length > 0)
      .sort((a, b) => NECESSITY_RANK[a.necessity] - NECESSITY_RANK[b.necessity] || b.weight - a.weight);
    const scenarioTopics = [
      ...[...(jdInsights?.interviewFocusAreas ?? [])]
        .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
        .map((f) => f.topic),
      ...(jd?.responsibilities ?? []),
      ...(jdInsights?.domainKnowledge ?? []),
    ].filter((t) => t && t.trim().length > 0);

    const allSpecs: PersonalizedSlotSpec[] = toPersonalize.map((slot) => {
      const base: PersonalizedSlotSpec = { slot, source: slot.targetSource ?? 'CV_GROUNDED', focus: null, contextLabel: null };
      switch (slot.phase) {
        case 'OPENING':
          return {
            ...base,
            source: hasCvMaterial ? 'CV_GROUNDED' : 'GENERIC',
            focus: jobTitle ? { title: jobTitle } : null,
            contextLabel: { en: 'Self-introduction', vi: 'Giới thiệu bản thân' },
          };
        case 'CV_DEEP_DIVE': {
          const hIndex = highlights.findIndex((h, i) => !usedHighlights.has(i) && !!h.challenges) >= 0
            ? highlights.findIndex((h, i) => !usedHighlights.has(i) && !!h.challenges)
            : highlights.findIndex((_, i) => !usedHighlights.has(i));
          if (hIndex >= 0) {
            usedHighlights.add(hIndex);
            const h = highlights[hIndex];
            const projectIndex = cvProjects.findIndex((p) => p.title.trim().toLowerCase() === h.name.trim().toLowerCase());
            return {
              ...base,
              source: 'CV_GROUNDED',
              focus: { title: h.name, detail: h.challenges, skillLabel: h.technologies[0] ?? null },
              contextLabel: projectLabel(h.name),
              cvProjectIndex: projectIndex >= 0 ? projectIndex : undefined,
            };
          }
          const pIndex = cvProjects.findIndex((_, i) => !usedProjects.has(i));
          if (pIndex >= 0) {
            usedProjects.add(pIndex);
            const p = cvProjects[pIndex];
            const skillId = p.skillIds[0]?.toString();
            return {
              ...base,
              source: 'CV_GROUNDED',
              focus: { title: p.title, detail: null, skillLabel: skillId ? skillNameById.get(skillId)?.en ?? null : null },
              contextLabel: projectLabel(p.title),
              cvProjectIndex: pIndex,
            };
          }
          const e = cvExperiences[0];
          return {
            ...base,
            source: 'CV_GROUNDED',
            focus: e ? { title: e.title } : null,
            contextLabel: e ? { en: shortLabel(`Experience: ${e.title}`), vi: shortLabel(`Kinh nghiệm: ${e.title}`) } : null,
          };
        }
        case 'SCENARIO': {
          const topic = scenarioTopics.find((t) => !usedScenario.has(t)) ?? null;
          if (topic) usedScenario.add(topic);
          return {
            ...base,
            source: 'PROBE_GAP',
            focus: { title: topic ?? (jobTitle ? `một tính năng quan trọng của vị trí ${jobTitle}` : 'một tính năng mới quan trọng của sản phẩm') },
            contextLabel: topic ? { en: shortLabel(`Scenario: ${topic}`), vi: shortLabel(`Tình huống: ${topic}`) } : { en: 'Scenario', vi: 'Tình huống' },
          };
        }
        case 'JD_TECHNICAL':
        default: {
          const wantGap = slot.targetSource === 'PROBE_GAP';
          const isGap = (r: IJobRequirement) => r.skillIds.some((id) => gapSkillIds.has(id.toString()));
          const requirement =
            sortedRequirements.find((r) => !usedRequirementIds.has(r.id) && (!wantGap || isGap(r))) ??
            sortedRequirements.find((r) => !usedRequirementIds.has(r.id)) ??
            null;
          if (requirement) usedRequirementIds.add(requirement.id);
          const skillId = requirement?.skillIds[0]?.toString();
          return {
            ...base,
            source: slot.targetSource ?? 'PROBE_GAP',
            focus: requirement
              ? { title: requirement.rawLabel, skillLabel: skillId ? skillNameById.get(skillId)?.en ?? null : null }
              : { title: jdInsights?.mustHaveSkills[0] ?? 'các kỹ năng cốt lõi của vị trí' },
            contextLabel: requirement ? jdRequirementLabel(requirement.rawLabel) : null,
            requirementId: requirement?.id,
          };
        }
      }
    });

    // Phien hoi thoai (P4-20): cau mo dau dung loi chao mau bam JD/CV, khong ton token.
    const fallbackFor = (spec: PersonalizedSlotSpec): SelectedQuestion =>
      this.cvGroundedQuestionBuilder.buildPhaseFallback({
        phase: spec.slot.phase,
        order: spec.slot.index + 1,
        difficulty: spec.slot.targetDifficulty,
        source: spec.source,
        jobTitle,
        focus: spec.focus,
        contextLabel: spec.contextLabel,
        requirementId: spec.requirementId,
        cvProjectIndex: spec.cvProjectIndex,
        focusSkills:
          spec.slot.phase === 'OPENING'
            ? (jdInsights?.mustHaveSkills?.length
                ? jdInsights.mustHaveSkills
                : [...(jdInsights?.techStack?.languages ?? []), ...(jdInsights?.techStack?.frameworks ?? [])]
              ).slice(0, 3)
            : undefined,
      });
    const templateSpecs = conversation ? allSpecs.filter((s) => s.slot.phase === 'OPENING') : [];
    for (const spec of templateSpecs) results.set(spec.slot.index, fallbackFor(spec));
    const specs = allSpecs.filter((s) => !templateSpecs.includes(s));

    // --- Mot lan goi AI cho moi o ca nhan hoa; loi/khong kha dung -> cau mau.
    let usage = ZERO_SELECTION_USAGE;
    let personalizedByAi = false;
    if (specs.length > 0) {
      const fullBriefing = buildPersonalizeBriefing(loaded.briefing, jd, cv);
      const aiAvailable = fullBriefing ? await this.aiAvailabilityService.isAvailable(AI_OPERATION) : false;
      if (aiAvailable && fullBriefing) {
        try {
          const response = await personalizeQuestionsSafely(this.aiProvider, {
            briefing: fullBriefing,
            language: setupData.language ?? 'VI',
            slots: specs.map((s) => ({
              slot: s.slot.index + 1,
              phase: s.slot.phase as PersonalizePhase,
              difficulty: s.slot.targetDifficulty,
              focus: s.focus ? [s.focus.title, s.focus.detail].filter(Boolean).join(' — ') : null,
            })),
          });
          await this.aiAvailabilityService.recordSuccess(AI_OPERATION);
          usage = response.audit;
          personalizedByAi = true;
          const bySlot = new Map(response.data.map((q) => [q.slot, q]));
          for (const spec of specs) {
            const q = bySlot.get(spec.slot.index + 1)!;
            results.set(spec.slot.index, {
              bankItemId: null,
              order: spec.slot.index + 1,
              content: q.content,
              difficulty: spec.slot.targetDifficulty,
              type: q.type,
              skillIds: [],
              expectedKeyPoints: q.expectedKeyPoints.map((kp, i) => ({
                id: `ai-kp-${spec.slot.index + 1}-${i}`,
                label: kp.label,
                weight: kp.weight,
                required: false,
                aliases: [],
                skillId: null,
              })),
              provenance: {
                source: spec.source,
                requirementId: spec.requirementId,
                cvProjectIndex: spec.cvProjectIndex,
                contextLabel: spec.contextLabel ?? q.contextLabel,
              },
              phase: spec.slot.phase,
            });
          }
        } catch {
          await this.aiAvailabilityService.recordFailure(AI_OPERATION);
          warnings.push({
            code: 'SELECTION_PERSONALIZE_FAILED',
            message: 'AI cá nhân hoá câu hỏi theo JD/CV thất bại, dùng câu hỏi mẫu.',
            audience: 'ADMIN',
          });
        }
      }
      if (!personalizedByAi) {
        for (const spec of specs) results.set(spec.slot.index, fallbackFor(spec));
      }
    }

    const orderedSlots = plan.filter((slot) => results.has(slot.index));
    const questions = orderedSlots
      .map((slot) => results.get(slot.index)!)
      .map((q, index) => ({ ...q, order: index + 1 }));
    const slots: ConversationSlotSeed[] | undefined = conversation
      ? orderedSlots.map((slot) => {
          const question = results.get(slot.index)!;
          const bankFilled = bankFilledSlots.has(slot.index);
          return {
            phase: question.phase ?? slot.phase,
            fill: bankFilled ? 'BANK' : 'PERSONALIZED',
            targetSource: slot.targetSource ?? null,
            targetDifficulty: slot.targetDifficulty,
            preferredTypes: slot.preferredTypes ?? [],
          };
        })
      : undefined;

    let fallbackTier = 0;
    if (convertedBankSlots > 0) {
      fallbackTier = personalizedByAi ? 4 : 2;
      warnings.push({
        code: 'SELECTION_BANK_SHORTAGE_JD',
        message: `Ngân hàng câu hỏi thiếu ${convertedBankSlots} câu kỹ thuật cho kỹ năng trong JD, đã bù bằng câu ${personalizedByAi ? 'AI' : 'mẫu'}.`,
        audience: 'ADMIN',
      });
    } else if (specs.length > 0 && !personalizedByAi) {
      fallbackTier = 2;
    }

    this.checkTechCoverage(questions, baseCandidates, technologyIds, blueprint.minTechCoverage, warnings);

    return {
      questions,
      ...(slots ? { slots } : {}),
      requestedCount: blueprint.questionCount,
      degraded: fallbackTier > 0,
      fallbackTier,
      warnings,
      usage,
    };
  }

  // Phien hoi thoai: chon TRE cau kho cho o ke tiep, dua tren tin hieu tu cac cau tra loi truoc
  // (do kho da dieu chinh, ky nang da the hien/khai khong dung). 0 token. Tra null neu kho can.
  async pickAdaptiveBankQuestion(input: AdaptivePickInput): Promise<SelectedQuestion | null> {
    const { setupData, userId, sessionId, slot } = input;
    const roleId = asObjectIdOrUndefined(setupData.jobPosition);
    const levelId = asObjectIdOrUndefined(setupData.level);
    const technologyIds = (setupData.techStacks ?? []).map(asObjectIdOrUndefined).filter((id): id is string => !!id);
    const loaded = await this.loadClassificationContext(setupData, userId);
    const { ctx, jd } = loaded;
    const isJdCv = !!loaded.fitAssessment && !!(loaded.cv || loaded.jd);
    const exclude = new Set(input.excludeBankItemIds);

    const loadCandidates = async (levels?: string[]): Promise<EngineCandidate[]> => {
      let items: IQuestionBankItem[];
      if (isJdCv) {
        const [bySkill, byTech] = await Promise.all([
          ctx.jdSkillIds.size > 0
            ? this.bankRepository.findPublishedCandidates({ levelIds: levels, skillIds: [...ctx.jdSkillIds] })
            : Promise.resolve([] as IQuestionBankItem[]),
          technologyIds.length > 0
            ? this.bankRepository.findPublishedCandidates({ levelIds: levels, technologyIds })
            : Promise.resolve([] as IQuestionBankItem[]),
        ]);
        items = [...bySkill, ...byTech];
      } else {
        items = await this.bankRepository.findPublishedCandidates({
          roleIds: roleId ? [roleId] : undefined,
          levelIds: levels,
          technologyIds: technologyIds.length ? technologyIds : undefined,
        });
      }
      const byId = new Map<string, EngineCandidate>();
      for (const item of items) {
        if (item.type === 'DISCOVERY' || item.type === 'MCQ') continue;
        const candidate = toEngineCandidate(item);
        if (!exclude.has(candidate.bankItemId)) byId.set(candidate.bankItemId, candidate);
      }
      return [...byId.values()];
    };

    const pool = await loadCandidates(levelId ? [levelId] : undefined);
    const weaknessMap = await this.userSkillProfileService.getWeaknessMap(
      userId,
      Array.from(new Set(pool.flatMap((c) => c.skillIds)))
    );
    const recencyMap = await this.buildRecencyMap(userId, 3, sessionId);
    const score = (candidates: EngineCandidate[]) =>
      computeScoredCandidates(
        candidates,
        ctx,
        (skillIds) => this.userSkillProfileService.weaknessMatchFor(skillIds, weaknessMap),
        (bankItemId) => recencyMap.get(bankItemId) ?? 0,
        DEFAULT_PRIORITY_WEIGHTS
      );

    const signals: EngineSignals = {
      demonstratedSignalBySkillId: new Map(
        input.skillSignals.filter((s) => s.disposition === 'CONFIRMED').map((s) => [s.skillId, Math.min(1, s.signal)])
      ),
      inflationPenaltyBySkillId: new Map(
        input.skillSignals.filter((s) => s.disposition === 'INFLATED').map((s) => [s.skillId, 1])
      ),
    };
    const skillCounts = new Map<string, number>();
    for (const skillId of input.askedSkillIds) skillCounts.set(skillId, (skillCounts.get(skillId) ?? 0) + 1);

    let pick = fillOneSlot(score(pool), slot, skillCounts, signals);
    if (!pick) {
      const adjacentLevelIds = await this.findAdjacentLevelIds(levelId);
      if (adjacentLevelIds.length > 0) pick = fillOneSlot(score(await loadCandidates(adjacentLevelIds)), slot, skillCounts, signals);
    }
    if (!pick) return null;

    const requirement = pick.provenance.requirementId
      ? (jd?.requirements ?? []).find((r) => r.id === pick!.provenance.requirementId)
      : undefined;
    let contextLabel: { en: string; vi: string } | undefined;
    if (requirement) {
      contextLabel = jdRequirementLabel(requirement.rawLabel);
    } else {
      const skillNameById = await this.loadSkillLabels();
      const skillId = pick.skillIds.find((id) => ctx.jdSkillIds.has(id)) ?? pick.skillIds[0];
      const skill = skillId ? skillNameById.get(skillId) : undefined;
      if (skill) contextLabel = { en: shortLabel(`Skill: ${skill.en}`), vi: shortLabel(`Kỹ năng: ${skill.vi}`) };
    }
    let phase: InterviewPhase | undefined = slot.phase ?? undefined;
    if (phase === 'SCENARIO' && !SCENARIO_TYPES.includes(pick.type)) phase = 'JD_TECHNICAL';
    return { ...pick, phase, provenance: { ...pick.provenance, contextLabel } };
  }

  // Ban chup followUps cua cac cau kho (de quyet dinh hoi noi tiep 0 token o tung luot).
  async loadBankFollowUps(bankItemIds: string[]): Promise<Map<string, { whenCoverageBelow: number; text: { en: string; vi: string } }[]>> {
    const ids = bankItemIds.filter((id) => HEX24.test(id));
    const result = new Map<string, { whenCoverageBelow: number; text: { en: string; vi: string } }[]>();
    if (ids.length === 0) return result;
    const items = await QuestionBankItem.find({ _id: { $in: ids } }).select('followUps').lean();
    for (const item of items) {
      result.set(
        String(item._id),
        (item.followUps ?? [])
          .filter((f) => f.text?.en && f.text?.vi)
          .map((f) => ({ whenCoverageBelow: f.whenCoverageBelow, text: { en: f.text.en, vi: f.text.vi } }))
      );
    }
    return result;
  }

  private async difficultyForLevel(levelId?: string): Promise<number | null> {
    if (!levelId) return null;
    const level = await Level.findById(levelId).select('code').lean<ILevel>();
    return level ? difficultyForSeniority(level.code) : null;
  }

  private async loadClassificationContext(
    setupData: InterviewSetupPayload,
    userId: string
  ): Promise<LoadedContext> {
    const ctx = emptyClassificationContext();
    const empty: LoadedContext = { ctx, cvInput: null, briefing: null, fitAssessment: null, cv: null, jd: null };
    if (!setupData.fitAssessmentId) return empty;

    const fitAssessment = await this.fitAssessmentRepository.findOwned(setupData.fitAssessmentId, userId);
    if (!fitAssessment) return empty;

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

    return { ctx, cvInput, briefing: buildInterviewBriefing(cvInsights, jdInsights), fitAssessment, cv, jd };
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
