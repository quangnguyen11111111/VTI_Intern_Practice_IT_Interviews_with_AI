// Tác dụng: Kiểm thử chấm điểm và xếp hạng câu hỏi ứng viên.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import {
  buildSlotPlan,
  classifySource,
  qualityScoreFor,
  runGreedySelection,
  EngineCandidate,
} from '../../src/services/selection/SelectionEngine';
import { emptyClassificationContext, DEFAULT_PRIORITY_WEIGHTS } from '../../src/services/selection/types';

function candidate(overrides: Partial<EngineCandidate> & { bankItemId: string }): EngineCandidate {
  return {
    bankItemId: overrides.bankItemId,
    technologyIds: overrides.technologyIds ?? [],
    skillIds: overrides.skillIds ?? [],
    difficulty: overrides.difficulty ?? 3,
    type: overrides.type ?? 'THEORY',
    content: overrides.content ?? { en: `Question ${overrides.bankItemId}`, vi: `Câu hỏi ${overrides.bankItemId}` },
    expectedKeyPoints: overrides.expectedKeyPoints ?? [],
    stats: overrides.stats ?? { timesAsked: 0, discriminationIndex: 0, pValue: 0.5 },
  };
}

const noWeakness = () => 0.5;
const noRecency = () => 0;

describe('buildSlotPlan', () => {
  it('expands the difficultyMatrix into one slot per count, length == questionCount', () => {
    const slots = buildSlotPlan({
      questionCount: 5,
      difficultyMatrix: { 1: 0, 2: 2, 3: 2, 4: 1, 5: 0 },
      typeQuota: {},
    });
    expect(slots).toHaveLength(5);
    expect(slots.map((s) => s.targetDifficulty).sort()).toEqual([2, 2, 3, 3, 4]);
  });

  it('expands typeQuota and leaves the rest of the slots type-free', () => {
    const slots = buildSlotPlan({
      questionCount: 4,
      difficultyMatrix: { 1: 0, 2: 2, 3: 2, 4: 0, 5: 0 },
      typeQuota: { THEORY: 1, PRACTICAL: 1 },
    });
    const types = slots.map((s) => s.requiredType);
    expect(types.filter((t) => t === 'THEORY')).toHaveLength(1);
    expect(types.filter((t) => t === 'PRACTICAL')).toHaveLength(1);
    expect(types.filter((t) => t === undefined)).toHaveLength(2);
  });

  it('allocates questionMix proportionally and keeps the total equal to questionCount', () => {
    const slots = buildSlotPlan({
      questionCount: 5,
      difficultyMatrix: { 1: 0, 2: 2, 3: 2, 4: 1, 5: 0 },
      typeQuota: {},
      questionMix: { verifyClaimed: 0.4, probeGap: 0.4, cvGrounded: 0.2 },
    });
    const sources = slots.map((s) => s.targetSource).filter(Boolean);
    expect(sources).toHaveLength(5);
  });
});

describe('classifySource', () => {
  const ctx = emptyClassificationContext();
  ctx.jdSkillIds.add('jd-only');
  ctx.jdSkillIds.add('both');
  ctx.cvSkillIds.add('cv-only');
  ctx.cvSkillIds.add('both');

  it('VERIFY_CLAIMED when a skill is required by JD and present in CV', () => {
    expect(classifySource(['both'], ctx)).toBe('VERIFY_CLAIMED');
  });

  it('PROBE_GAP when required by JD but absent from CV', () => {
    expect(classifySource(['jd-only'], ctx)).toBe('PROBE_GAP');
  });

  it('CV_GROUNDED when present in CV but not required by JD', () => {
    expect(classifySource(['cv-only'], ctx)).toBe('CV_GROUNDED');
  });

  it('GENERIC when neither JD nor CV mention the skill', () => {
    expect(classifySource(['unknown'], ctx)).toBe('GENERIC');
  });
});

describe('qualityScoreFor', () => {
  it('returns a neutral prior for never-asked items so new curated content is not starved', () => {
    expect(qualityScoreFor({ timesAsked: 0, discriminationIndex: 0, pValue: 0.5 })).toBe(0.6);
  });

  it('rewards high discrimination and balanced difficulty for well-exercised items', () => {
    const good = qualityScoreFor({ timesAsked: 50, discriminationIndex: 1, pValue: 0.5 });
    const bad = qualityScoreFor({ timesAsked: 50, discriminationIndex: -1, pValue: 0.95 });
    expect(good).toBeGreaterThan(bad);
  });
});

describe('runGreedySelection', () => {
  it('fills every slot exactly once when inventory matches the plan 1:1', () => {
    const slotPlan = buildSlotPlan({
      questionCount: 3,
      difficultyMatrix: { 1: 0, 2: 1, 3: 1, 4: 1, 5: 0 },
      typeQuota: {},
    });
    const candidates = [
      candidate({ bankItemId: 'a', difficulty: 2 }),
      candidate({ bankItemId: 'b', difficulty: 3 }),
      candidate({ bankItemId: 'c', difficulty: 4 }),
    ];

    const { picks, unfilled } = runGreedySelection(
      candidates,
      slotPlan,
      emptyClassificationContext(),
      noWeakness,
      noRecency
    );

    expect(unfilled).toHaveLength(0);
    expect(picks).toHaveLength(3);
    expect(new Set(picks.map((p) => p.bankItemId)).size).toBe(3);
    // Order 1..N, sorted later by the orchestrator — here it's one order per original slot index.
    expect(picks.map((p) => p.order).sort()).toEqual([1, 2, 3]);
  });

  it('never selects the same bank item twice even when it matches several slots', () => {
    const slotPlan = buildSlotPlan({
      questionCount: 3,
      difficultyMatrix: { 1: 0, 2: 0, 3: 3, 4: 0, 5: 0 },
      typeQuota: {},
    });
    const candidates = [candidate({ bankItemId: 'only-one', difficulty: 3, skillIds: ['s1'] })];

    const { picks, unfilled } = runGreedySelection(
      candidates,
      slotPlan,
      emptyClassificationContext(),
      noWeakness,
      noRecency
    );

    expect(picks).toHaveLength(1);
    expect(unfilled).toHaveLength(2);
  });

  it('phase 3 borrows from an adjacent difficulty bucket (+-1) when the exact bucket is exhausted', () => {
    const slotPlan = buildSlotPlan({
      questionCount: 2,
      difficultyMatrix: { 1: 0, 2: 0, 3: 2, 4: 0, 5: 0 },
      typeQuota: {},
    });
    // Only one item at difficulty 3, but one at 4 (distance 1) that can be borrowed.
    const candidates = [
      candidate({ bankItemId: 'a', difficulty: 3, skillIds: ['s1'] }),
      candidate({ bankItemId: 'b', difficulty: 4, skillIds: ['s2'] }),
    ];

    const { picks, unfilled } = runGreedySelection(
      candidates,
      slotPlan,
      emptyClassificationContext(),
      noWeakness,
      noRecency
    );

    expect(unfilled).toHaveLength(0);
    expect(picks.map((p) => p.bankItemId).sort()).toEqual(['a', 'b']);
  });

  it('prioritizes higher weaknessMatch over quality when both compete for the same slot', () => {
    const slotPlan = buildSlotPlan({
      questionCount: 1,
      difficultyMatrix: { 1: 0, 2: 0, 3: 1, 4: 0, 5: 0 },
      typeQuota: {},
    });
    const candidates = [
      candidate({ bankItemId: 'weak-skill', difficulty: 3, skillIds: ['weak'] }),
      candidate({ bankItemId: 'strong-skill', difficulty: 3, skillIds: ['strong'], stats: { timesAsked: 50, discriminationIndex: 1, pValue: 0.5 } }),
    ];
    const weaknessMatchFor = (skillIds: string[]) => (skillIds.includes('weak') ? 1 : 0);

    const { picks } = runGreedySelection(
      candidates,
      slotPlan,
      emptyClassificationContext(),
      weaknessMatchFor,
      noRecency,
      { ...DEFAULT_PRIORITY_WEIGHTS, weaknessMatch: 5, qualityScore: 0.1 }
    );

    expect(picks[0].bankItemId).toBe('weak-skill');
  });

  it('leaves slots unfilled (for the orchestrator fallback tiers) when inventory is empty', () => {
    const slotPlan = buildSlotPlan({
      questionCount: 2,
      difficultyMatrix: { 1: 0, 2: 1, 3: 1, 4: 0, 5: 0 },
      typeQuota: {},
    });
    const { picks, unfilled } = runGreedySelection([], slotPlan, emptyClassificationContext(), noWeakness, noRecency);
    expect(picks).toHaveLength(0);
    expect(unfilled).toHaveLength(2);
  });
});
