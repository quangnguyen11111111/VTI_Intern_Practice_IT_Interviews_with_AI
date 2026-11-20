// Tác dụng: Kiểm thử lập lại kế hoạch câu hỏi theo câu trả lời.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { AdaptivePlanner } from '../../src/services/selection/AdaptivePlanner';
import { buildSlotPlan } from '../../src/services/selection/SelectionEngine';
import { emptyClassificationContext } from '../../src/services/selection/types';
import { EngineCandidate } from '../../src/services/selection/SelectionEngine';
import { DemonstratedSkillSignal } from '../../src/services/discovery/DemonstratedSkillDetector';

function candidate(overrides: Partial<EngineCandidate> & { bankItemId: string }): EngineCandidate {
  return {
    bankItemId: overrides.bankItemId,
    technologyIds: overrides.technologyIds ?? [],
    skillIds: overrides.skillIds ?? [],
    difficulty: overrides.difficulty ?? 3,
    type: overrides.type ?? 'THEORY',
    content: overrides.content ?? { en: `Q ${overrides.bankItemId}`, vi: `C ${overrides.bankItemId}` },
    expectedKeyPoints: overrides.expectedKeyPoints ?? [],
    stats: overrides.stats ?? { timesAsked: 0, discriminationIndex: 0, pValue: 0.5 },
  };
}

const noWeakness = () => 0.5;
const noRecency = () => 0;

describe('AdaptivePlanner', () => {
  const planner = new AdaptivePlanner();
  const slotPlan = buildSlotPlan({
    questionCount: 3,
    difficultyMatrix: { 1: 0, 2: 1, 3: 1, 4: 1, 5: 0 },
    typeQuota: {},
  });

  it('createInitialPlan starts with no locked questions and replanCount 0', () => {
    const plan = planner.createInitialPlan([], slotPlan);
    expect(plan.locked).toHaveLength(0);
    expect(plan.remainingSlots).toHaveLength(3);
    expect(plan.replanCount).toBe(0);
  });

  it('caps replanCount at 2 — a third replan is a no-op (v2.1: toi da 2 lan/phien)', () => {
    let plan = planner.createInitialPlan([], slotPlan);
    plan = planner.replan(plan, 9);
    plan = planner.replan(plan, 9);
    expect(plan.replanCount).toBe(2);
    const before = JSON.stringify(plan.remainingSlots);
    plan = planner.replan(plan, 1);
    expect(plan.replanCount).toBe(2);
    expect(JSON.stringify(plan.remainingSlots)).toBe(before);
  });

  it('escalates remaining slot difficulty by +1 (capped at 5) when recent score is high', () => {
    let plan = planner.createInitialPlan([], slotPlan);
    plan = planner.replan(plan, 9);
    for (const slot of plan.remainingSlots) {
      expect(slot.targetDifficulty).toBeLessThanOrEqual(5);
    }
    const original = slotPlan.map((s) => s.targetDifficulty);
    const updated = plan.remainingSlots.map((s) => s.targetDifficulty);
    expect(updated.every((d, i) => d === Math.min(5, original[i] + 1))).toBe(true);
  });

  it('de-escalates remaining slot difficulty by -1 (floor 1) when recent score is low', () => {
    let plan = planner.createInitialPlan([], slotPlan);
    plan = planner.replan(plan, 2);
    const original = slotPlan.map((s) => s.targetDifficulty);
    const updated = plan.remainingSlots.map((s) => s.targetDifficulty);
    expect(updated.every((d, i) => d === Math.max(1, original[i] - 1))).toBe(true);
  });

  it('resolveNext locks the lowest-index remaining slot and moves it out of remainingSlots', () => {
    const pool = [candidate({ bankItemId: 'a', difficulty: 2, skillIds: ['s1'] })];
    const plan = planner.createInitialPlan(pool, slotPlan);
    const { picked, plan: nextPlan } = planner.resolveNext(plan, {
      ctx: emptyClassificationContext(),
      weaknessMatchFor: noWeakness,
      recencyPenaltyFor: noRecency,
    });

    expect(picked?.bankItemId).toBe('a');
    expect(nextPlan.locked).toHaveLength(1);
    expect(nextPlan.remainingSlots).toHaveLength(2);
  });

  it('returns null and still drops the slot when no candidate is available', () => {
    const plan = planner.createInitialPlan([], slotPlan);
    const { picked, plan: nextPlan } = planner.resolveNext(plan, {
      ctx: emptyClassificationContext(),
      weaknessMatchFor: noWeakness,
      recencyPenaltyFor: noRecency,
    });

    expect(picked).toBeNull();
    expect(nextPlan.remainingSlots).toHaveLength(2);
  });

  it('boosts a candidate touching a CONFIRMED demonstrated skill over an equally-scored rival', () => {
    const pool = [
      candidate({ bankItemId: 'plain', difficulty: 2, skillIds: ['other'] }),
      candidate({ bankItemId: 'demonstrated', difficulty: 2, skillIds: ['shown'] }),
    ];
    const plan = planner.createInitialPlan(pool, slotPlan);
    const signals: DemonstratedSkillSignal[] = [
      { skillId: 'shown', disposition: 'CONFIRMED', mentionCount: 3, depthWeight: 1, signal: 3 },
    ];

    const { picked } = planner.resolveNext(plan, {
      ctx: emptyClassificationContext(),
      weaknessMatchFor: noWeakness,
      recencyPenaltyFor: noRecency,
      demonstratedSignals: signals,
    });

    expect(picked?.bankItemId).toBe('demonstrated');
  });
});
