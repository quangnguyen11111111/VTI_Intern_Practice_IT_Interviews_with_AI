// Tác dụng: bước 3 của một lượt: quyết định lượt tiếp theo (`planNext`): dò kỹ năng + AnswerAssessor (0 token) →
//   TurnDecider → dựng câu nối tiếp (ngân hàng / AI probe ≤ 2 / câu mẫu) hoặc đổi độ khó + chọn câu chính kế tiếp, hoặc câu kết.
//   Chỉ tính toán, KHÔNG ghi DB (ghi ở turn-store.ts).
/*
 * ĐỌC THEO LUỒNG: được gọi từ ConversationService.answerTurn (bước 3), ngoài transaction vì có thể gọi AI.
 * planNext: detectSkills (DemonstratedSkillDetector) → assessAnswer (độ phủ, 0 token)
 *   → discovery/skill-evidence.ts (F-03: CONFIRMED/INFLATED/HIDDEN) → TurnDecider.decideTurn
 *   → FOLLOW_UP: buildFollowUp (ngân hàng → AI probe ≤ 2/phiên → câu mẫu)
 *   → NEXT: replan (AdaptivePlanner đổi độ khó) + resolveNextMain (chọn câu cho ô kế tiếp)
 *   → CLOSING: câu kết (không chấm)   → FINISH: đánh dấu xong, answerTurn đưa lệnh chấm vào Outbox.
 * → Đọc tiếp: AnswerAssessor.ts, TurnDecider.ts, selection/AdaptivePlanner.ts. Mục 3.8 trong tài liệu.
 */
import { IAiProvider, AiUsageMetadata } from '../../domain/interview/types';
import { ConversationSlotState, ConversationState } from '../../domain/interview/conversation';
import { MAX_AI_PROBES, MAX_FOLLOW_UPS } from '../../domain/interview/constants';
import { IInterviewQuestionFollowUp } from '../../models/interview-question.model';
import { QuestionSelectionService } from '../selection/QuestionSelectionService';
import { CvGroundedQuestionBuilder } from '../selection/CvGroundedQuestionBuilder';
import { AdaptivePlanner } from '../selection/AdaptivePlanner';
import { InterviewPhase, QuestionSource, SelectedQuestion } from '../selection/types';
import { QuestionBankItemType } from '../../models/question-bank-item.model';
import { DemonstratedSkillDetector, DemonstratedSkillSignal } from '../discovery/DemonstratedSkillDetector';
import { mergeSkillEvidence, turnSkillEvidence } from '../discovery/skill-evidence';
import { AiAvailabilityService } from '../ai/AiAvailabilityService';
import { INTERVIEW_PROBE_PROMPT_VERSION, probeQuestionSafely } from '../ai/interview-probe-prompt';
import { logger } from '../../infrastructure/logging/logger';
import { assessAnswer, AnswerAssessment } from './AnswerAssessor';
import { decideTurn, FollowUpSource, isAiProbePriority, isGreyZone, recentScoreFor, TurnDecision } from './TurnDecider';
import { AnswerQuality, fallbackFollowUp, followUpLead, Line, transitionLead } from './interviewer-lines';
import { questionFromDraft } from './conversation-builder';
import { clamp, clampDifficulty, keyPointsOf, parentTextOf, probeFailureReason, withTimeout } from './turn-helpers';
import { PlannedNext } from './turn-types';

const PROBE_OPERATION = 'AI_PROBE';
// PROBE-1 (14/12/2026): 6 s -> 12 s. Do tren Vertex (gemini-3.8-flash) 14/12: trung vi 8,6-11,7 s, phan lon qua 6 s nen
// gan nhu luon roi ve cau mau. 12 s cung muc voi AI lam ro (CLARIFY_TIMEOUT_MS); qua 12 s van dung cau kho / cau mau.
const PROBE_TIMEOUT_MS = 12000;
const MAX_DIFFICULTY_SHIFT = 2;

// Tao bang `new` trong ConversationService (khong dang ky DI rieng): dung chung dependency cua service.
export class TurnPlanner {
  constructor(
    private readonly selectionService: QuestionSelectionService,
    private readonly questionBuilder: CvGroundedQuestionBuilder,
    private readonly skillDetector: DemonstratedSkillDetector,
    private readonly adaptivePlanner: AdaptivePlanner,
    private readonly aiAvailability: AiAvailabilityService,
    private readonly aiProvider: IAiProvider
  ) {}

  async planNext(
    session: any,
    conversation: ConversationState,
    questions: any[],
    current: any,
    answerText: string,
    skipped: boolean
  ): Promise<PlannedNext> {
    const state: ConversationState = JSON.parse(JSON.stringify(conversation));
    const kind: 'MAIN' | 'FOLLOW_UP' | 'CLOSING' = current.kind ?? 'MAIN';
    const currentSkillIds: string[] = (current.skillIds ?? []).map((id: unknown) => String(id));

    // 1) Nhac ten ky nang (0 token) + danh gia cuc bo. F-03: chi DO o day, phan loai CONFIRMED/INFLATED/HIDDEN
    // lam SAU khi biet chat luong cau tra loi (buoc 1b).
    const cvSkillIds = Array.isArray(state.cvSkillIds) ? state.cvSkillIds : null;
    let detected: DemonstratedSkillSignal[] = [];
    let techMentions = 0;
    if (!skipped && kind !== 'CLOSING') {
      detected = await this.detectSkills([...new Set([...currentSkillIds, ...(cvSkillIds ?? [])])], answerText);
      techMentions = detected.reduce((sum, s) => sum + s.mentionCount, 0);
    }
    const assessment: AnswerAssessment =
      kind === 'CLOSING'
        ? { coverage: 0, quality: skipped ? 'SKIPPED' : 'OK', missingKeyPoints: [], misconceptionKeyPoints: [], empty: skipped, dontKnow: false, wordCount: 0 }
        : assessAnswer({
            answer: answerText,
            skipped,
            expectedKeyPoints: keyPointsOf(current),
            techMentions,
            // H1: cau noi tiep dung chung y chinh voi cau chinh -> loai ca tu cua cau chinh lan cau noi tiep.
            questionText: [current.content?.en, current.content?.vi, ...(kind === 'FOLLOW_UP' ? parentTextOf(questions, current) : [])],
            phase: current.phase ?? null,
            questionType: current.type ?? null,
          });
    const answeredCoverage = kind === 'CLOSING' ? null : assessment.coverage;
    if (kind !== 'CLOSING') {
      // 1b) F-03: tra loi dat + nhac ky nang -> CONFIRMED (HIDDEN neu CV khong ghi); tra loi yeu -> ky nang cua cau
      // hoi INFLATED, ke ca khi co nhac ten; cau co phat bieu sai (F-03 phan 2) cung vay. Bang chung tot o cau
      // khac van giu (mergeSkillEvidence).
      mergeSkillEvidence(
        state.skillSignals,
        turnSkillEvidence({
          detected,
          questionSkillIds: currentSkillIds,
          cvSkillIds,
          quality: assessment.quality,
          misconceptionCount: assessment.misconceptionKeyPoints.length,
        })
      );
    }

    // 2) Quyet dinh hanh dong.
    const mainQuestion = kind === 'FOLLOW_UP' ? questions.find((q) => String(q._id) === String(current.parentQuestionId)) : current;
    const remainingMainSlots = state.plan.filter((s) => !s.questionId).length;
    const mainAlreadyFollowedUp = kind === 'MAIN' && questions.some((q) => String(q.parentQuestionId ?? '') === String(current._id));
    // F-06: kiem AI san sang cho moi cau chinh vung xam con co the hoi noi tiep (truoc day chi khi kho khong co cau noi
    // tiep, nen voi kho C2 AI probe khong bao gio chay). TurnDecider quyet dinh co dung AI hay cau kho.
    const needsAiCheck =
      kind === 'MAIN' &&
      isGreyZone(assessment) &&
      !mainAlreadyFollowedUp &&
      state.followUpsUsed < MAX_FOLLOW_UPS &&
      state.aiProbesUsed < MAX_AI_PROBES;
    const aiAvailable = needsAiCheck && !!this.aiProvider.extractDocument ? await this.aiAvailability.isAvailable(PROBE_OPERATION) : false;
    // F-06: id y chinh con thieu, nang nhat truoc, de chon cau noi tiep nham dung y do.
    const missingLabels = new Set(assessment.missingKeyPoints);
    const missingKeyPointIds = (current.expectedKeyPoints ?? [])
      .filter((kp: any) => missingLabels.has(kp.label?.en))
      .sort((a: any, b: any) => (b.weight ?? 0) - (a.weight ?? 0))
      .map((kp: any) => String(kp.id));
    const decision = decideTurn({
      currentKind: kind,
      assessment,
      mainAlreadyFollowedUp,
      followUpsUsed: state.followUpsUsed,
      aiProbesUsed: state.aiProbesUsed,
      bankFollowUps: current.followUps ?? [],
      aiAvailable,
      remainingMainSlots,
      missingKeyPointIds,
      aiPriority: isAiProbePriority(current.phase ?? null, current.type ?? null),
    });

    // Chu de chinh hoan tat (khong hoi noi tiep nua) -> ghi do phu cua chu de.
    // F-07 (03/12/2026): chu de mo dau (gioi thieu ban than) khong tinh vao doi do kho: no do cach ke chuyen, khong do
    // kien thuc; truoc day nguoi gioi viet "do an / em phu trach" bi keo do kho xuong ngay tu dau.
    const openingTopic = mainQuestion?.phase === 'OPENING' || mainQuestion?.type === 'DISCOVERY';
    if (decision.action !== 'FOLLOW_UP' && kind !== 'CLOSING' && !openingTopic) {
      const topicCoverage =
        kind === 'FOLLOW_UP' && mainQuestion?.localCoverage != null
          ? Math.max(mainQuestion.localCoverage, assessment.coverage)
          : assessment.coverage;
      state.coverageHistory.push(Math.round(topicCoverage * 100) / 100);
    }

    const seed = questions.length;
    const base: Omit<PlannedNext, 'decision'> = {
      nextQuestion: null,
      nextKind: null,
      parentQuestionId: null,
      lead: null,
      followUps: [],
      state,
      probeUsage: null,
      answeredCoverage,
    };

    switch (decision.action) {
      case 'FINISH': {
        state.stage = 'DONE';
        state.currentQuestionId = null;
        return { ...base, decision };
      }
      case 'FOLLOW_UP': {
        const followUp = await this.buildFollowUp(session, current, assessment, answerText, decision, state, seed);
        state.followUpsUsed += 1;
        return {
          ...base,
          decision,
          nextQuestion: followUp.question,
          nextKind: 'FOLLOW_UP',
          parentQuestionId: String(current._id),
          lead: followUpLead(followUp.source, decision.intent, seed),
          probeUsage: followUp.usage,
        };
      }
      case 'NEXT': {
        const delta = this.replan(state);
        const quality = this.topicQuality(state, assessment);
        const next = await this.resolveNextMain(session, state, questions);
        if (next) {
          state.mainAsked += 1;
          next.slot.questionId = '__PENDING__';
          return {
            ...base,
            decision,
            nextQuestion: next.question,
            nextKind: 'MAIN',
            lead: transitionLead({
              previousQuality: quality,
              nextPhase: next.question.phase ?? next.slot.phase,
              difficultyDelta: realDifficultyChange(delta, mainQuestion?.difficulty, next.question.difficulty),
              seed,
            }),
            followUps: next.followUps,
          };
        }
        // Kho can het cau cho cac o con lai -> chuyen sang cau ket.
        return this.closing(base, state, quality, seed);
      }
      case 'CLOSING':
      default:
        return this.closing(base, state, this.topicQuality(state, assessment), seed);
    }
  }

  private closing(base: Omit<PlannedNext, 'decision'>, state: ConversationState, quality: AnswerQuality, seed: number): PlannedNext {
    state.stage = 'CLOSING';
    const question = this.questionBuilder.buildPhaseFallback({
      phase: 'CLOSING',
      order: 0,
      difficulty: 1,
      source: 'GENERIC',
      jobTitle: null,
      focus: null,
      contextLabel: { en: 'Your questions', vi: 'Câu hỏi của bạn' },
    });
    return {
      ...base,
      decision: { action: 'CLOSING' },
      nextQuestion: question,
      nextKind: 'CLOSING',
      lead: transitionLead({ previousQuality: quality, nextPhase: 'CLOSING', difficultyDelta: 0, seed }),
    };
  }

  private topicQuality(state: ConversationState, assessment: AnswerAssessment): AnswerQuality {
    if (assessment.quality === 'SKIPPED') return 'SKIPPED';
    const last = state.coverageHistory[state.coverageHistory.length - 1];
    if (last === undefined) return assessment.quality;
    return last >= 0.65 ? 'STRONG' : last < 0.2 || assessment.dontKnow ? 'WEAK' : 'OK';
  }

  // AdaptivePlanner.replan: tang/giam do kho cac o con lai theo do phu 2 chu de gan nhat (toi da 2 lan/phien).
  private replan(state: ConversationState): number {
    const remaining = state.plan.filter((s) => !s.questionId);
    if (remaining.length === 0) return 0;
    const recent = recentScoreFor(state.coverageHistory);
    const sessionPlan = {
      locked: [],
      remainingSlots: remaining.map((s) => ({ index: s.index, targetDifficulty: clampDifficulty(s.targetDifficulty + state.difficultyShift) })),
      candidatePool: [],
      replanCount: state.replanCount,
    };
    const replanned = this.adaptivePlanner.replan(sessionPlan, recent);
    const before = sessionPlan.remainingSlots[0].targetDifficulty;
    const after = replanned.remainingSlots.find((s) => s.index === sessionPlan.remainingSlots[0].index)?.targetDifficulty ?? before;
    const delta = after - before;
    // Chi tinh mot lan replan khi thuc su doi do kho (khong lang phi luot replan).
    if (delta === 0) return 0;
    state.replanCount = replanned.replanCount;
    state.difficultyShift = clamp(state.difficultyShift + delta, -MAX_DIFFICULTY_SHIFT, MAX_DIFFICULTY_SHIFT);
    return delta;
  }

  private async resolveNextMain(
    session: any,
    state: ConversationState,
    questions: any[]
  ): Promise<{ slot: ConversationSlotState; question: SelectedQuestion; followUps: IInterviewQuestionFollowUp[] } | null> {
    const used = new Set(state.usedBankItemIds);
    const askedSkillIds = questions.flatMap((q) => (q.skillIds ?? []).map((id: unknown) => String(id)));
    for (const slot of [...state.plan].sort((a, b) => a.index - b.index)) {
      if (slot.questionId) continue;
      const difficulty = clampDifficulty(slot.targetDifficulty + state.difficultyShift);
      const draft = slot.draft ? questionFromDraft(slot.draft) : null;
      let question: SelectedQuestion | null = null;
      if (slot.fill === 'BANK') {
        question = await this.selectionService
          .pickAdaptiveBankQuestion({
            setupData: session.setupData,
            userId: String(session.userId ?? ''),
            sessionId: String(session._id),
            slot: {
              index: slot.index,
              phase: (slot.phase as InterviewPhase | null) ?? null,
              targetSource: (slot.targetSource as QuestionSource | null) ?? null,
              targetDifficulty: difficulty,
              preferredTypes: (slot.preferredTypes ?? []) as QuestionBankItemType[],
            },
            excludeBankItemIds: [...used],
            askedSkillIds,
            skillSignals: state.skillSignals,
          })
          .catch(() => null);
      }
      if (!question && draft && (!draft.bankItemId || !used.has(draft.bankItemId))) question = draft;
      if (!question) {
        // Khong con cau phu hop cho o nay: bo qua o, thu o tiep theo.
        slot.questionId = 'SKIPPED';
        continue;
      }
      if (question.bankItemId) state.usedBankItemIds.push(question.bankItemId);
      const followUps = question.bankItemId
        ? (await this.selectionService.loadBankFollowUps([question.bankItemId])).get(question.bankItemId) ?? []
        : [];
      return { slot, question, followUps };
    }
    return null;
  }

  private async buildFollowUp(
    session: any,
    current: any,
    assessment: AnswerAssessment,
    answerText: string,
    decision: Extract<TurnDecision, { action: 'FOLLOW_UP' }>,
    state: ConversationState,
    seed: number
  ): Promise<{ question: SelectedQuestion; usage: AiUsageMetadata | null; source: FollowUpSource }> {
    let content: Line | null = null;
    let usage: AiUsageMetadata | null = null;
    // Nguon THAT cua cau noi tiep (de loi dan dung su that, F-06).
    let source: FollowUpSource = 'TEMPLATE';
    if (decision.source === 'BANK' && decision.bankFollowUp) {
      content = decision.bankFollowUp.text;
      source = 'BANK';
    } else if (decision.source === 'AI') {
      state.aiProbesUsed += 1;
      const probeStartedAt = Date.now();
      try {
        const language = session.setupData?.language === 'EN' ? 'EN' : 'VI';
        const result = await withTimeout(
          probeQuestionSafely(this.aiProvider, {
            question: language === 'EN' ? current.content.en : current.content.vi,
            answer: answerText,
            missingKeyPoints: assessment.missingKeyPoints,
            phase: current.phase ?? null,
            language,
          }),
          PROBE_TIMEOUT_MS
        );
        content = result.data.content;
        usage = result.audit;
        source = 'AI';
        await this.aiAvailability.recordSuccess(PROBE_OPERATION);
      } catch (error) {
        // PROBE-1: truoc day nuot loi im lang -> khong biet vi sao toan dung cau mau. Ghi MA ly do, khong ghi noi dung.
        logger.warn('ai.probe_failed', {
          reasonCode: probeFailureReason(error),
          durationMs: Date.now() - probeStartedAt,
          resourceType: 'interview',
          resourceId: String(session._id),
          promptVersion: INTERVIEW_PROBE_PROMPT_VERSION,
        });
        await this.aiAvailability.recordFailure(PROBE_OPERATION).catch(() => undefined);
      }
      // F-06: AI loi / qua gio -> cau kho nham y con thieu (neu co) truoc cau mau.
      if (!content && decision.bankFollowUp) {
        content = decision.bankFollowUp.text;
        source = 'BANK';
      }
    }
    if (!content) {
      content = fallbackFollowUp(current.phase ?? null, seed);
      source = 'TEMPLATE';
    }

    // Y chinh mong doi cua cau noi tiep (de AnswerAssessor do cau tra loi tiep theo), F-06:
    // - hoi lai y thieu (GAP, moi nguon) -> MOI y con thieu, nhu truoc. Khong thu hep ve mot y targetKeyPointId: thu
    //   o probe persona, liet ke 2 alias cua mot y la du 0,9 -> STRONG -> duoc NANG do kho (lo hong nhoi tu khoa F-01).
    // - dao sau (DEEPEN) -> khong y nao (do do cu the); do phu chu de lay max voi cau chinh nen khong bi keo xuong.
    const missing = new Set(assessment.missingKeyPoints);
    const expectedKeyPoints = (current.expectedKeyPoints ?? [])
      .filter((kp: any) => decision.intent !== 'DEEPEN' && missing.has(kp.label.en))
      .map((kp: any) => ({
        id: `${kp.id}-fu`,
        label: kp.label,
        weight: kp.weight,
        required: false,
        aliases: kp.aliases ?? [],
        misconceptions: kp.misconceptions ?? [],
        skillId: kp.skillId ? String(kp.skillId) : null,
      }));
    const totalWeight = expectedKeyPoints.reduce((sum: number, kp: { weight: number }) => sum + kp.weight, 0);
    return {
      question: {
        bankItemId: null,
        order: 0,
        content,
        difficulty: current.difficulty ?? 3,
        type: current.type ?? 'PRACTICAL',
        skillIds: (current.skillIds ?? []).map((id: unknown) => String(id)),
        expectedKeyPoints: expectedKeyPoints.map((kp: any) => ({
          ...kp,
          weight: totalWeight > 0 ? Math.round((kp.weight / totalWeight) * 1000) / 1000 : kp.weight,
        })),
        provenance: {
          source: current.provenance?.source ?? 'GENERIC',
          requirementId: current.provenance?.requirementId ?? undefined,
          cvProjectIndex: current.provenance?.cvProjectIndex ?? undefined,
          contextLabel: current.provenance?.contextLabel ?? undefined,
        },
        phase: current.phase ?? undefined,
      },
      usage,
      source,
    };
  }

  private async detectSkills(skillIds: string[], answer: string) {
    try {
      return await this.skillDetector.detect(skillIds, answer);
    } catch {
      return [];
    }
  }
}

// F-07 (03/12/2026): chi noi "nang / ha do kho" khi planner vua doi do kho (delta) VA cau ke tiep thuc su kho hon / de
// hon cau chinh truoc theo cung chieu. Truoc day loi dan noi "nang do kho" khi do lech chi quay tu -1 ve 0.
export function realDifficultyChange(
  delta: number,
  previousDifficulty: number | null | undefined,
  nextDifficulty: number | null | undefined
): number {
  if (delta === 0 || previousDifficulty == null || nextDifficulty == null) return 0;
  const actual = nextDifficulty - previousDifficulty;
  return Math.sign(actual) === Math.sign(delta) ? Math.sign(actual) : 0;
}
