// Tác dụng: Phỏng vấn hội thoại: chọn TRỄ một câu trong kho cho lượt kế tiếp, dựa trên tín hiệu từ câu
//   trả lời trước (độ khó đã điều chỉnh, kỹ năng đã thể hiện / khai không đúng). 0 token; trả null nếu kho
//   cạn để nơi gọi dùng câu dự phòng.
import { IQuestionBankItemRepository } from '../../repositories/interfaces/IQuestionBankItemRepository';
import { IQuestionBankItem, QuestionBankItemType } from '../../models/question-bank-item.model';
import { InterviewSetupPayload } from '../../domain/interview/types';
import type { ConversationSkillSignal } from '../../domain/interview/conversation';
import { UserSkillProfileService } from './UserSkillProfileService';
import { EngineCandidate, EngineSignals, ScoredCandidate, SlotSpec, attemptFillSlots, computeScoredCandidates } from './SelectionEngine';
import { DEFAULT_PRIORITY_WEIGHTS, InterviewPhase, QuestionSource, SelectedQuestion } from './types';
import { SelectionDataLoader } from './SelectionDataLoader';
import { loadFocusAwareCandidates } from './focus-topic';
import { SCENARIO_TYPES, asObjectIdOrUndefined, jdRequirementLabel, shortLabel, toEngineCandidate } from './selection-helpers';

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
// Export cho thuc nghiem P6-B (scripts/selection-experiment/): chien luoc ADAPTIVE dung dung ham nay.
export function fillOneSlot(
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

export class AdaptiveQuestionPicker {
  constructor(
    private readonly bankRepository: IQuestionBankItemRepository,
    private readonly userSkillProfileService: UserSkillProfileService,
    private readonly loader: SelectionDataLoader
  ) {}

  // Phien hoi thoai: chon TRE cau kho cho o ke tiep, dua tren tin hieu tu cac cau tra loi truoc
  // (do kho da dieu chinh, ky nang da the hien/khai khong dung). 0 token. Tra null neu kho can.
  async pick(input: AdaptivePickInput): Promise<SelectedQuestion | null> {
    const { setupData, userId, sessionId, slot } = input;
    const roleId = asObjectIdOrUndefined(setupData.jobPosition);
    const levelId = asObjectIdOrUndefined(setupData.level);
    const technologyIds = (setupData.techStacks ?? []).map(asObjectIdOrUndefined).filter((id): id is string => !!id);
    const loaded = await this.loader.loadClassificationContext(setupData, userId);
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
        // 4.4: phien "Luyen chu de nay" -> uu tien cau thuoc ky nang trong tam (con it nhat 1 cau chua hoi),
        // het thi noi ve bo loc thuong.
        items = await loadFocusAwareCandidates(
          this.bankRepository,
          {
            roleIds: roleId ? [roleId] : undefined,
            levelIds: levels,
            technologyIds: technologyIds.length ? technologyIds : undefined,
          },
          setupData.focusSkillIds,
          1,
          exclude
        );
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
    const recencyMap = await this.loader.buildRecencyMap(userId, 3, sessionId);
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
        // F-03: HIDDEN cung la "da the hien" (truoc F-03 HIDDEN bi gop thanh CONFIRMED).
        input.skillSignals
          .filter((s) => s.disposition === 'CONFIRMED' || s.disposition === 'HIDDEN')
          .map((s) => [s.skillId, Math.min(1, s.signal)])
      ),
      inflationPenaltyBySkillId: new Map(
        input.skillSignals.filter((s) => s.disposition === 'INFLATED').map((s) => [s.skillId, 1])
      ),
    };
    const skillCounts = new Map<string, number>();
    for (const skillId of input.askedSkillIds) skillCounts.set(skillId, (skillCounts.get(skillId) ?? 0) + 1);

    let pick = fillOneSlot(score(pool), slot, skillCounts, signals);
    if (!pick) {
      const adjacentLevelIds = await this.loader.findAdjacentLevelIds(levelId);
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
      const skillNameById = await this.loader.loadSkillLabels();
      const skillId = pick.skillIds.find((id) => ctx.jdSkillIds.has(id)) ?? pick.skillIds[0];
      const skill = skillId ? skillNameById.get(skillId) : undefined;
      if (skill) contextLabel = { en: shortLabel(`Skill: ${skill.en}`), vi: shortLabel(`Kỹ năng: ${skill.vi}`) };
    }
    let phase: InterviewPhase | undefined = slot.phase ?? undefined;
    if (phase === 'SCENARIO' && !SCENARIO_TYPES.includes(pick.type)) phase = 'JD_TECHNICAL';
    return { ...pick, phase, provenance: { ...pick.provenance, contextLabel } };
  }
}
