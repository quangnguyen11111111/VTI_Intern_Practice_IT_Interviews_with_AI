// Tác dụng: SessionPlan thích ứng: `createInitialPlan`, `replan` (điều chỉnh độ khó), `resolveNext`.
import { injectable } from 'tsyringe';
import { DemonstratedSkillSignal } from '../discovery/DemonstratedSkillDetector';
import { SelectedQuestion, SelectionClassificationContext, PriorityWeights, DEFAULT_PRIORITY_WEIGHTS } from './types';
import { EngineCandidate, SlotSpec, EngineSignals, computeScoredCandidates, attemptFillSlots } from './SelectionEngine';

// P2-9.1 (v2.1): SessionPlan theo dung dac ta checklist — locked la cac cau da hoi (khong doi lai),
// remainingSlots la KE HOACH (chua gan cau hoi cu the) de replan() con duoc dieu chinh do kho,
// candidatePool la pool da loc tu B1 (khong doi trong suot phien), replanCount gioi han toi da 2 lan.
export interface SessionPlan {
  locked: SelectedQuestion[];
  remainingSlots: SlotSpec[];
  candidatePool: EngineCandidate[];
  replanCount: number;
}

export interface ResolveNextInput {
  ctx: SelectionClassificationContext;
  weaknessMatchFor: (skillIds: string[]) => number;
  recencyPenaltyFor: (bankItemId: string) => number;
  demonstratedSignals?: DemonstratedSkillSignal[];
  weights?: PriorityWeights;
}

const MAX_REPLANS = 2;
const ESCALATE_SCORE_THRESHOLD = 8;
const DEESCALATE_SCORE_THRESHOLD = 4;

function deriveEngineSignals(signals: DemonstratedSkillSignal[]): EngineSignals {
  const demonstratedSignalBySkillId = new Map<string, number>();
  const inflationPenaltyBySkillId = new Map<string, number>();
  for (const signal of signals) {
    if (signal.disposition === 'CONFIRMED') {
      const existing = demonstratedSignalBySkillId.get(signal.skillId) ?? 0;
      if (signal.signal > existing) demonstratedSignalBySkillId.set(signal.skillId, signal.signal);
    }
    if (signal.disposition === 'INFLATED') {
      inflationPenaltyBySkillId.set(signal.skillId, 1);
    }
  }
  return { demonstratedSignalBySkillId, inflationPenaltyBySkillId };
}

function clampDifficulty(value: number): number {
  return Math.max(1, Math.min(5, value));
}

// Dung de theo DemonstratedSkillDetector (P0-17) + diem phan hoi gan nhat; goi sau DISCOVERY
// va moi 2 cau chinh (toi da 2 lan/phien, do caller trong state machine P4 tu dem va goi).
@injectable()
export class AdaptivePlanner {
  createInitialPlan(candidatePool: EngineCandidate[], slotPlan: SlotSpec[]): SessionPlan {
    return { locked: [], remainingSlots: slotPlan, candidatePool, replanCount: 0 };
  }

  canReplan(plan: SessionPlan): boolean {
    return plan.replanCount < MAX_REPLANS && plan.remainingSlots.length > 0;
  }

  // Nang/ha do kho cua cac slot CON LAI theo man trinh dien thuc te (P2-2: difficultyMatrix la
  // phan phoi muc tieu, duoc dieu chinh o day). Khong dong lai cau hoi da hoi (locked).
  replan(plan: SessionPlan, averageRecentScore: number | null): SessionPlan {
    if (!this.canReplan(plan)) return plan;

    let delta = 0;
    if (averageRecentScore !== null) {
      if (averageRecentScore >= ESCALATE_SCORE_THRESHOLD) delta = 1;
      else if (averageRecentScore <= DEESCALATE_SCORE_THRESHOLD) delta = -1;
    }

    const remainingSlots =
      delta === 0
        ? plan.remainingSlots
        : plan.remainingSlots.map((slot) => ({ ...slot, targetDifficulty: clampDifficulty(slot.targetDifficulty + delta) }));

    return { ...plan, remainingSlots, replanCount: plan.replanCount + 1 };
  }

  // Chot cau hoi KE TIEP (slot co index nho nhat trong remainingSlots) dua tren tin hieu moi nhat
  // tu DemonstratedSkillDetector. Tra ve null neu khong co ung vien phu hop — luc do caller
  // (QuestionSelectionService) can roi vao cac tang fallback B6 nhu binh thuong.
  resolveNext(plan: SessionPlan, input: ResolveNextInput): { picked: SelectedQuestion | null; plan: SessionPlan } {
    if (plan.remainingSlots.length === 0) return { picked: null, plan };

    const [nextSlot, ...restSlots] = [...plan.remainingSlots].sort((a, b) => a.index - b.index);
    const weights = input.weights ?? DEFAULT_PRIORITY_WEIGHTS;
    const signals = deriveEngineSignals(input.demonstratedSignals ?? []);
    const lockedIds = new Set(plan.locked.map((q) => q.bankItemId).filter((id): id is string => !!id));

    const selectedSkillCounts = new Map<string, number>();
    for (const question of plan.locked) {
      for (const skillId of question.skillIds) {
        selectedSkillCounts.set(skillId, (selectedSkillCounts.get(skillId) ?? 0) + 1);
      }
    }

    const scored = computeScoredCandidates(plan.candidatePool, input.ctx, input.weaknessMatchFor, input.recencyPenaltyFor, weights);
    const { picks } = attemptFillSlots(
      scored,
      [nextSlot],
      { diversityCap: Infinity, difficultyWindow: 1, typeStrict: false },
      lockedIds,
      selectedSkillCounts,
      weights,
      signals
    );

    if (picks.length === 0) return { picked: null, plan: { ...plan, remainingSlots: restSlots } };

    const picked = picks[0];
    return {
      picked,
      plan: { ...plan, locked: [...plan.locked, picked], remainingSlots: restSlots },
    };
  }
}
