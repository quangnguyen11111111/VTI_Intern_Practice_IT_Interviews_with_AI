// Tác dụng: Chấm/xếp hạng ứng viên câu hỏi, tham lam theo slot với 4 pha nới lỏng ràng buộc.
import { QuestionBankItemType } from '../../models/question-bank-item.model';
import {
  DEFAULT_PRIORITY_WEIGHTS,
  PriorityWeights,
  QuestionSource,
  SelectedExpectedKeyPoint,
  SelectedQuestion,
  SelectionClassificationContext,
} from './types';

export interface EngineCandidate {
  bankItemId: string;
  technologyIds: string[];
  skillIds: string[];
  difficulty: number;
  type: QuestionBankItemType;
  content: { en: string; vi: string };
  expectedKeyPoints: SelectedExpectedKeyPoint[];
  stats: { timesAsked: number; discriminationIndex: number; pValue: number };
}

export interface SlotPlanInput {
  questionCount: number;
  difficultyMatrix: Record<number, number>;
  typeQuota: Partial<Record<QuestionBankItemType, number>>;
  questionMix?: { verifyClaimed: number; probeGap: number; cvGrounded: number } | null;
}

export interface SlotSpec {
  index: number;
  targetDifficulty: number;
  requiredType?: QuestionBankItemType;
  targetSource?: QuestionSource;
}

export interface EngineSignals {
  demonstratedSignalBySkillId?: Map<string, number>;
  inflationPenaltyBySkillId?: Map<string, number>;
}

export interface FillOptions {
  diversityCap: number;
  difficultyWindow: number;
  typeStrict: boolean;
}

export interface EngineSelectionResult {
  picks: SelectedQuestion[];
  unfilled: SlotSpec[];
}

const SOURCE_MATCH_BONUS = 0.3;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function buildSlotPlan(input: SlotPlanInput): SlotSpec[] {
  const difficulties: number[] = [];
  for (let d = 1; d <= 5; d += 1) {
    const count = input.difficultyMatrix[d] ?? 0;
    for (let i = 0; i < count; i += 1) difficulties.push(d);
  }
  while (difficulties.length < input.questionCount) difficulties.push(3);
  difficulties.length = input.questionCount;

  const types: (QuestionBankItemType | undefined)[] = [];
  for (const [type, count] of Object.entries(input.typeQuota)) {
    for (let i = 0; i < (count ?? 0); i += 1) types.push(type as QuestionBankItemType);
  }
  while (types.length < input.questionCount) types.push(undefined);
  types.length = input.questionCount;

  const sources: (QuestionSource | undefined)[] = [];
  if (input.questionMix) {
    const raw: [QuestionSource, number][] = [
      ['VERIFY_CLAIMED', input.questionMix.verifyClaimed * input.questionCount],
      ['PROBE_GAP', input.questionMix.probeGap * input.questionCount],
      ['CV_GROUNDED', input.questionMix.cvGrounded * input.questionCount],
    ];
    const floors = raw.map(([source, value]) => [source, Math.floor(value), value - Math.floor(value)] as const);
    let allocated = floors.reduce((sum, [, count]) => sum + count, 0);
    const remainders = [...floors].sort((a, b) => b[2] - a[2]);
    let remainderIndex = 0;
    const counts = new Map(floors.map(([source, count]) => [source, count]));
    while (allocated < input.questionCount && remainderIndex < remainders.length) {
      const [source] = remainders[remainderIndex];
      counts.set(source, (counts.get(source) ?? 0) + 1);
      allocated += 1;
      remainderIndex += 1;
    }
    for (const [source, count] of counts) {
      for (let i = 0; i < count; i += 1) sources.push(source);
    }
  }
  while (sources.length < input.questionCount) sources.push(undefined);
  sources.length = input.questionCount;

  return difficulties.map((targetDifficulty, index) => ({
    index,
    targetDifficulty,
    requiredType: types[index],
    targetSource: sources[index],
  }));
}

export function classifySource(skillIds: string[], ctx: SelectionClassificationContext): QuestionSource {
  const hasJd = skillIds.some((id) => ctx.jdSkillIds.has(id));
  const hasCv = skillIds.some((id) => ctx.cvSkillIds.has(id));
  if (hasJd && hasCv) return 'VERIFY_CLAIMED';
  if (hasJd) return 'PROBE_GAP';
  if (hasCv) return 'CV_GROUNDED';
  return 'GENERIC';
}

export function requirementWeightFor(
  skillIds: string[],
  ctx: SelectionClassificationContext
): { weight: number; requirementId?: string } {
  let best: { weight: number; requirementId?: string } = { weight: 0 };
  for (const skillId of skillIds) {
    const requirement = ctx.bestRequirementBySkillId.get(skillId);
    if (requirement && requirement.weight > best.weight) {
      best = { weight: requirement.weight, requirementId: requirement.id };
    }
  }
  return best;
}

export function fitGapScoreFor(skillIds: string[], ctx: SelectionClassificationContext): number {
  let best = 0;
  for (const skillId of skillIds) {
    const gap = ctx.fitGapBySkillId.get(skillId) ?? 0;
    if (gap > best) best = gap;
  }
  return best;
}

export function qualityScoreFor(stats: EngineCandidate['stats']): number {
  if (!stats || stats.timesAsked === 0) return 0.6;
  const discrimination = clamp01((stats.discriminationIndex + 1) / 2);
  const difficultyBalance = 1 - Math.abs(stats.pValue - 0.5) * 2;
  return clamp01(0.6 * discrimination + 0.4 * difficultyBalance);
}

export interface ScoredCandidate {
  item: EngineCandidate;
  source: QuestionSource;
  requirementId?: string;
  staticScore: number;
}

export function computeScoredCandidates(
  candidates: EngineCandidate[],
  ctx: SelectionClassificationContext,
  weaknessMatchFor: (skillIds: string[]) => number,
  recencyPenaltyFor: (bankItemId: string) => number,
  weights: PriorityWeights
): ScoredCandidate[] {
  return candidates.map((item) => {
    const source = classifySource(item.skillIds, ctx);
    const { weight: requirementWeight, requirementId } = requirementWeightFor(item.skillIds, ctx);
    const fitGapScore = fitGapScoreFor(item.skillIds, ctx);
    const qualityScore = qualityScoreFor(item.stats);
    const weaknessMatch = weaknessMatchFor(item.skillIds);
    const recencyPenalty = recencyPenaltyFor(item.bankItemId);

    const staticScore =
      weights.weaknessMatch * weaknessMatch +
      weights.qualityScore * qualityScore +
      weights.requirementWeight * requirementWeight +
      weights.fitGapScore * fitGapScore -
      weights.recencyPenalty * recencyPenalty;

    return { item, source, requirementId, staticScore };
  });
}

export function redundancyOf(skillIds: string[], selectedSkillCounts: Map<string, number>): number {
  if (skillIds.length === 0) return 0;
  const total = skillIds.reduce((sum, id) => sum + (selectedSkillCounts.get(id) ?? 0), 0);
  return clamp01(total / (skillIds.length * 2));
}

function toSelectedQuestion(scored: ScoredCandidate, slot: SlotSpec, order: number): SelectedQuestion {
  return {
    bankItemId: scored.item.bankItemId,
    order,
    content: scored.item.content,
    difficulty: scored.item.difficulty,
    type: scored.item.type,
    skillIds: scored.item.skillIds,
    expectedKeyPoints: scored.item.expectedKeyPoints,
    provenance: { source: scored.source, requirementId: scored.requirementId },
  };
}

// Mot lan "ruot" cho mot danh sach slot voi MOT muc do noi long rang buoc co dinh (B5).
// Dung lai o ca pha trong runGreedySelection va o cac tang fallback cua B6 (tang 1, tang 3).
export function attemptFillSlots(
  scored: ScoredCandidate[],
  slots: SlotSpec[],
  options: FillOptions,
  selectedIds: Set<string>,
  selectedSkillCounts: Map<string, number>,
  weights: PriorityWeights,
  signals: EngineSignals
): { picks: SelectedQuestion[]; unfilled: SlotSpec[] } {
  const picks: SelectedQuestion[] = [];
  const unfilled: SlotSpec[] = [];

  for (const slot of slots) {
    const eligible = scored.filter((candidate) => {
      if (selectedIds.has(candidate.item.bankItemId)) return false;
      if (Math.abs(candidate.item.difficulty - slot.targetDifficulty) > options.difficultyWindow) return false;
      if (options.typeStrict && slot.requiredType && candidate.item.type !== slot.requiredType) return false;
      if (options.diversityCap !== Infinity) {
        const wouldExceed = candidate.item.skillIds.some(
          (skillId) => (selectedSkillCounts.get(skillId) ?? 0) >= options.diversityCap
        );
        if (wouldExceed) return false;
      }
      return true;
    });

    if (eligible.length === 0) {
      unfilled.push(slot);
      continue;
    }

    let best: { candidate: ScoredCandidate; score: number } | null = null;
    for (const candidate of eligible) {
      const demonstratedSignal = Math.max(
        0,
        ...candidate.item.skillIds.map((id) => signals.demonstratedSignalBySkillId?.get(id) ?? 0)
      );
      const inflationPenalty = Math.max(
        0,
        ...candidate.item.skillIds.map((id) => signals.inflationPenaltyBySkillId?.get(id) ?? 0)
      );
      const redundancy = redundancyOf(candidate.item.skillIds, selectedSkillCounts);
      const sourceBonus = slot.targetSource && candidate.source === slot.targetSource ? SOURCE_MATCH_BONUS : 0;
      const score =
        candidate.staticScore -
        weights.redundancy * redundancy +
        weights.demonstratedSignal * demonstratedSignal -
        weights.inflationPenalty * inflationPenalty +
        sourceBonus;

      if (!best || score > best.score || (score === best.score && candidate.item.bankItemId < best.candidate.item.bankItemId)) {
        best = { candidate, score };
      }
    }

    const chosen = best!.candidate;
    selectedIds.add(chosen.item.bankItemId);
    for (const skillId of chosen.item.skillIds) {
      selectedSkillCounts.set(skillId, (selectedSkillCounts.get(skillId) ?? 0) + 1);
    }
    picks.push(toSelectedQuestion(chosen, slot, slot.index + 1));
  }

  return { picks, unfilled };
}

// B2/B4/B5: 4 pha noi long dan — "noi da dang truoc, noi rang buoc cung sau cung":
//  pha 1: dung het rang buoc (tran moi skill + dung bac kho + dung type)
//  pha 2: bo tran da dang (cho phep lap skill)
//  pha 3: noi bien do kho +-1
//  pha 4: bo luon rang buoc type
// Slot con lai sau pha 4 duoc tra ve cho QuestionSelectionService xu ly tiep o tang fallback B6.
export function runGreedySelection(
  candidates: EngineCandidate[],
  slotPlan: SlotSpec[],
  ctx: SelectionClassificationContext,
  weaknessMatchFor: (skillIds: string[]) => number,
  recencyPenaltyFor: (bankItemId: string) => number,
  weights: PriorityWeights = DEFAULT_PRIORITY_WEIGHTS,
  signals: EngineSignals = {},
  excludeBankItemIds: Set<string> = new Set()
): EngineSelectionResult {
  const scored = computeScoredCandidates(candidates, ctx, weaknessMatchFor, recencyPenaltyFor, weights);
  const selectedIds = new Set(excludeBankItemIds);
  const selectedSkillCounts = new Map<string, number>();
  const maxPerSkill = Math.max(2, Math.ceil(slotPlan.length / 3));

  const phases: FillOptions[] = [
    { diversityCap: maxPerSkill, difficultyWindow: 0, typeStrict: true },
    { diversityCap: Infinity, difficultyWindow: 0, typeStrict: true },
    { diversityCap: Infinity, difficultyWindow: 1, typeStrict: true },
    { diversityCap: Infinity, difficultyWindow: 1, typeStrict: false },
  ];

  let pending = slotPlan;
  const picks: SelectedQuestion[] = [];

  for (const options of phases) {
    if (pending.length === 0) break;
    const result = attemptFillSlots(scored, pending, options, selectedIds, selectedSkillCounts, weights, signals);
    picks.push(...result.picks);
    pending = result.unfilled;
  }

  return { picks, unfilled: pending };
}
