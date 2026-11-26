// Tác dụng: Điểm vào chọn câu hỏi cho một phiên phỏng vấn. selectForSession: luồng thủ công lọc ngân hàng
//   theo role/level/tech + blueprint với các tầng dự phòng (nới độ khó → câu từ CV → level lân cận → AI
//   draft → cảnh báo); phiên có JD+CV giao cho JdCvSessionSelector. Phiên hội thoại chọn câu từng lượt qua
//   pickAdaptiveBankQuestion (AdaptiveQuestionPicker). Đọc dữ liệu qua SelectionDataLoader.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: InterviewOperationProcessor (selectForSession, loadBankFollowUps) và ConversationService (pickAdaptiveBankQuestion).
 * selectForSession: phiên có fitAssessmentId → JdCvSessionSelector.select (kế hoạch 5 giai đoạn, InterviewPlanBuilder);
 *   phiên thủ công → blueprint + SelectionEngine, thiếu câu thì đi qua các tầng dự phòng (xem dòng Tác dụng).
 * pickAdaptiveBankQuestion: phiên hội thoại chọn TRỄ một câu ngân hàng cho lượt kế tiếp → AdaptiveQuestionPicker.
 * → Đọc tiếp: JdCvSessionSelector.ts, InterviewPlanBuilder.ts, SelectionEngine.ts, AdaptiveQuestionPicker.ts.
 */
import { inject, injectable } from 'tsyringe';
import { IQuestionBankItemRepository } from '../../repositories/interfaces/IQuestionBankItemRepository';
import { IInterviewBlueprintRepository } from '../../repositories/interfaces/IInterviewBlueprintRepository';
import { ICandidateProfileRepository } from '../../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { MAIN_QUESTION_COUNT, QUESTION_COUNT } from '../../domain/interview/constants';
import { InterviewSetupPayload, IAiProvider } from '../../domain/interview/types';
import { generateThroughBoundary } from '../ai/prompt-security';
import { resolveGenerationSetup } from '../ai/job-security';
import { validateGeneratedQuestions } from '../ai/output-validation';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { UserSkillProfileService } from './UserSkillProfileService';
import { CvGroundedQuestionBuilder } from './CvGroundedQuestionBuilder';
import { mapLegacyDifficulty } from './difficulty-mapping';
import {
  ConversationSlotSeed,
  DEFAULT_PRIORITY_WEIGHTS,
  SelectedQuestion,
  SelectionOptions,
  SelectionResult,
  SelectionWarning,
  ZERO_SELECTION_USAGE,
} from './types';
import { buildSlotPlan, runGreedySelection, attemptFillSlots, computeScoredCandidates } from './SelectionEngine';
import { SelectionDataLoader, BankFollowUp } from './SelectionDataLoader';
import { JdCvSessionSelector } from './JdCvSessionSelector';
import { AdaptiveQuestionPicker, AdaptivePickInput } from './AdaptiveQuestionPicker';
import {
  AI_OPERATION,
  asObjectIdOrUndefined,
  averageDifficulty,
  checkTechCoverage,
  defaultBlueprint,
  fitBlueprintToQuestionCount,
  toEngineCandidate,
} from './selection-helpers';
import { loadFocusAwareCandidates } from './focus-topic';

// Giu duong import cu cho code/test dang dung cac ham/kieu nay tu file nay.
export { buildInterviewBriefing, buildPersonalizeBriefing } from './question-briefing';
export { fitBlueprintToQuestionCount } from './selection-helpers';
export type { AdaptivePickInput, AdaptivePickSlot } from './AdaptiveQuestionPicker';

@injectable()
export class QuestionSelectionService {
  private readonly loader: SelectionDataLoader;
  private readonly jdCvSelector: JdCvSessionSelector;
  private readonly adaptivePicker: AdaptiveQuestionPicker;

  constructor(
    @inject('IQuestionBankItemRepository') private readonly bankRepository: IQuestionBankItemRepository,
    @inject('IInterviewBlueprintRepository') private readonly blueprintRepository: IInterviewBlueprintRepository,
    @inject('ICandidateProfileRepository') candidateProfileRepository: ICandidateProfileRepository,
    @inject('IJobRequirementProfileRepository') jobRequirementProfileRepository: IJobRequirementProfileRepository,
    @inject('IFitAssessmentRepository') fitAssessmentRepository: IFitAssessmentRepository,
    @inject('ISkillNodeRepository') skillNodeRepository: ISkillNodeRepository,
    @inject(UserSkillProfileService) private readonly userSkillProfileService: UserSkillProfileService,
    @inject(CvGroundedQuestionBuilder) private readonly cvGroundedQuestionBuilder: CvGroundedQuestionBuilder,
    @inject(AiAvailabilityService) private readonly aiAvailabilityService: AiAvailabilityService,
    @inject('IAiProvider') private readonly aiProvider: IAiProvider
  ) {
    this.loader = new SelectionDataLoader(
      fitAssessmentRepository,
      candidateProfileRepository,
      jobRequirementProfileRepository,
      skillNodeRepository
    );
    this.jdCvSelector = new JdCvSessionSelector(
      bankRepository,
      userSkillProfileService,
      cvGroundedQuestionBuilder,
      aiAvailabilityService,
      aiProvider,
      this.loader
    );
    this.adaptivePicker = new AdaptiveQuestionPicker(bankRepository, userSkillProfileService, this.loader);
  }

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

    const loaded = await this.loader.loadClassificationContext(setupData, userId);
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
      return this.jdCvSelector.select({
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
    // 4.4: phien "Luyen chu de nay" -> cau thuoc ky nang trong tam dung truoc, thieu thi noi ve bo loc thuong.
    const baseItems = await loadFocusAwareCandidates(this.bankRepository, baseFilter, setupData.focusSkillIds, questionCount);
    const baseCandidates = baseItems.map(toEngineCandidate);

    const allSkillIds = Array.from(new Set(baseCandidates.flatMap((c) => c.skillIds)));
    const weaknessMap = await this.userSkillProfileService.getWeaknessMap(userId, allSkillIds);
    const recencyMap = await this.loader.buildRecencyMap(userId, blueprint.recencyCooldownSessions, currentSessionId);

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
      const skillNameById = await this.loader.loadSkillLabels();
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
      const adjacentLevelIds = await this.loader.findAdjacentLevelIds(levelId);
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

    checkTechCoverage(picks, baseCandidates, technologyIds, blueprint.minTechCoverage, warnings);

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
      const recency = await this.loader.buildRecencyMap(params.userId, Math.max(params.cooldownSessions, 3), params.currentSessionId);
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

  // Phien hoi thoai: chon TRE cau kho cho o ke tiep (xem AdaptiveQuestionPicker). 0 token. Tra null neu kho can.
  async pickAdaptiveBankQuestion(input: AdaptivePickInput): Promise<SelectedQuestion | null> {
    return this.adaptivePicker.pick(input);
  }

  // Ban chup followUps cua cac cau kho (de quyet dinh hoi noi tiep 0 token o tung luot).
  async loadBankFollowUps(bankItemIds: string[]): Promise<Map<string, BankFollowUp[]>> {
    return this.loader.loadBankFollowUps(bankItemIds);
  }
}
