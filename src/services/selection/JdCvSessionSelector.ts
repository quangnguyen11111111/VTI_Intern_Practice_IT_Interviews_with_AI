// Tác dụng: Chọn câu hỏi cho phiên có JD + CV: lập kế hoạch theo giai đoạn (mở đầu → dự án CV → kỹ thuật
//   JD → tình huống); câu kỹ thuật lấy từ ngân hàng lọc theo kỹ năng JD; câu mở đầu/dự án/tình huống do
//   AI cá nhân hoá trong MỘT lần gọi (AI lỗi → câu mẫu, 0 token). Ô dự án CV ưu tiên câu ứng viên vừa
//   viết thêm trong "CV theo JD" về kỹ năng JD cần (MATCH-4).
import { IQuestionBankItemRepository } from '../../repositories/interfaces/IQuestionBankItemRepository';
import { IQuestionBankItem } from '../../models/question-bank-item.model';
import { IFitAssessment } from '../../models/fit-assessment.model';
import { IJobRequirement } from '../../models/job-requirement-profile.model';
import { InterviewSetupPayload, IAiProvider, InterviewPracticeMode } from '../../domain/interview/types';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { PersonalizePhase, personalizeQuestionsSafely } from '../ai/interview-personalize-prompt';
import { UserSkillProfileService } from './UserSkillProfileService';
import { CvGroundedQuestionBuilder } from './CvGroundedQuestionBuilder';
import { PlannedSlot, buildInterviewPlan, difficultyForSeniority } from './InterviewPlanBuilder';
import { EngineCandidate, ScoredCandidate, SlotSpec, attemptFillSlots, computeScoredCandidates } from './SelectionEngine';
import {
  ConversationSlotSeed,
  DEFAULT_PRIORITY_WEIGHTS,
  InterviewPhase,
  QuestionSource,
  SelectedQuestion,
  SelectionResult,
  SelectionWarning,
  ZERO_SELECTION_USAGE,
} from './types';
import { LoadedContext, SelectionDataLoader } from './SelectionDataLoader';
import { buildPersonalizeBriefing } from './question-briefing';
import { claimKey, pickClaimToVerify } from './edited-cv';
import {
  AI_OPERATION,
  BlueprintShape,
  NECESSITY_RANK,
  PRIORITY_ORDER,
  SCENARIO_TYPES,
  checkTechCoverage,
  jdRequirementLabel,
  projectLabel,
  shortLabel,
  toEngineCandidate,
} from './selection-helpers';

interface PersonalizedSlotSpec {
  slot: PlannedSlot;
  source: QuestionSource;
  focus: { title: string; detail?: string | null; skillLabel?: string | null; isNewClaim?: boolean } | null;
  contextLabel: { en: string; vi: string } | null;
  requirementId?: string;
  cvProjectIndex?: number;
  cvClaimKey?: string;
}

export interface JdCvSessionParams {
  setupData: InterviewSetupPayload;
  userId: string;
  currentSessionId?: string;
  levelId?: string;
  technologyIds: string[];
  blueprint: BlueprintShape;
  warnings: SelectionWarning[];
  conversation?: boolean;
  loaded: LoadedContext & { fitAssessment: IFitAssessment };
}

export class JdCvSessionSelector {
  constructor(
    private readonly bankRepository: IQuestionBankItemRepository,
    private readonly userSkillProfileService: UserSkillProfileService,
    private readonly cvGroundedQuestionBuilder: CvGroundedQuestionBuilder,
    private readonly aiAvailabilityService: AiAvailabilityService,
    private readonly aiProvider: IAiProvider,
    private readonly loader: SelectionDataLoader
  ) {}

  // Nhanh JD+CV: ke hoach phien theo giai doan; cau ky thuat lay tu kho loc theo ky nang JD, cau
  // mo dau/du an/tinh huong do AI ca nhan hoa trong MOT lan goi (that bai -> cau mau, 0 token).
  async select(params: JdCvSessionParams): Promise<SelectionResult> {
    const { setupData, userId, currentSessionId, levelId, technologyIds, blueprint, warnings, loaded } = params;
    const conversation = params.conversation === true;
    const { ctx, cv, jd, fitAssessment, editedCv } = loaded;
    const cvInsights = cv?.interviewInsights ?? null;
    const jdInsights = jd?.interviewInsights ?? null;
    const mode: InterviewPracticeMode = setupData.mode ?? fitAssessment.recommendedMode ?? 'TARGET';

    const levelDifficulty = await this.loader.difficultyForLevel(levelId);
    const baseDifficulty =
      (mode === 'CALIBRATED' ? difficultyForSeniority(cvInsights?.seniority) : difficultyForSeniority(jdInsights?.seniority)) ??
      levelDifficulty ??
      3;

    const gapSkillIds = new Set<string>([...ctx.jdSkillIds].filter((id) => !ctx.cvSkillIds.has(id)));
    // Báo cáo Fit tính trên CV gốc: kỹ năng người dùng vừa ghi thêm vào CV không còn là "CV chưa có".
    const addedSkillIds = new Set(editedCv?.addedSkillIds ?? []);
    for (const [skillId, gap] of ctx.fitGapBySkillId) {
      if (gap > 0 && ctx.jdSkillIds.has(skillId) && !addedSkillIds.has(skillId)) gapSkillIds.add(skillId);
    }

    const cvProjects = cv?.projects ?? [];
    const cvExperiences = cv?.experiences ?? [];
    const highlights = cvInsights?.projectHighlights ?? [];
    // Vị trí dự án trong hồ sơ CV gốc (provenance.cvProjectIndex); dự án người dùng thêm thì không có.
    const originalProjectIndex = (index: number): number | undefined =>
      index < 0 ? undefined : editedCv ? editedCv.projectOrigins[index] ?? undefined : index;
    // MATCH-5: mỗi buổi hỏi một câu mới khác nhau.
    const claimHistory = editedCv?.newClaims.length
      ? await this.loader.loadClaimHistory(userId, setupData.fitAssessmentId!, currentSessionId)
      : [];
    let claimToVerify = pickClaimToVerify(editedCv, ctx.jdSkillIds, claimHistory);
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
    const recencyMap = await this.loader.buildRecencyMap(userId, blueprint.recencyCooldownSessions, currentSessionId);
    const weaknessMatchFor = (skillIds: string[]) => this.userSkillProfileService.weaknessMatchFor(skillIds, weaknessMap);
    const recencyPenaltyFor = (bankItemId: string) => recencyMap.get(bankItemId) ?? 0;
    const score = (candidates: EngineCandidate[]) =>
      computeScoredCandidates(candidates, ctx, weaknessMatchFor, recencyPenaltyFor, DEFAULT_PRIORITY_WEIGHTS);

    const skillNameById = await this.loader.loadSkillLabels();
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
          const adjacentLevelIds = await this.loader.findAdjacentLevelIds(levelId);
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
          if (claimToVerify) {
            const claim = claimToVerify;
            claimToVerify = null;
            const skillId = claim.skillIds.find((id) => ctx.jdSkillIds.has(id));
            const title = claim.title || (claim.kind === 'PROJECT' ? 'Dự án' : 'Kinh nghiệm');
            return {
              ...base,
              source: 'CV_GROUNDED',
              focus: {
                title,
                detail: claim.text,
                skillLabel: skillId ? skillNameById.get(skillId)?.en ?? null : null,
                isNewClaim: true,
              },
              contextLabel: { en: shortLabel(`New in your CV: ${title}`), vi: shortLabel(`Câu mới trong CV: ${title}`) },
              cvProjectIndex: claim.kind === 'PROJECT' ? originalProjectIndex(claim.index) : undefined,
              cvClaimKey: claimKey(claim.text),
            };
          }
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
              cvProjectIndex: originalProjectIndex(projectIndex),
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
              cvProjectIndex: originalProjectIndex(pIndex),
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
        cvClaimKey: spec.cvClaimKey,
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
      const fullBriefing = buildPersonalizeBriefing(loaded.briefing, jd, cv, editedCv?.newClaims ?? []);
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
              focus: s.focus
                ? [s.focus.title, s.focus.isNewClaim ? 'câu ứng viên vừa viết thêm trong CV, cần kiểm chứng' : null, s.focus.detail]
                    .filter(Boolean)
                    .join(' — ')
                : null,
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
                cvClaimKey: spec.cvClaimKey,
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

    checkTechCoverage(questions, baseCandidates, technologyIds, blueprint.minTechCoverage, warnings);

    return {
      questions,
      ...(slots ? { slots } : {}),
      ...(cv ? { cvSkillIds: [...ctx.cvSkillIds] } : {}),
      requestedCount: blueprint.questionCount,
      degraded: fallbackTier > 0,
      fallbackTier,
      warnings,
      usage,
    };
  }
}
