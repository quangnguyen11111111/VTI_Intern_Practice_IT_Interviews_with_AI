// Tác dụng: Kiểm thử phân loại lỗ hổng kỹ năng.
import { describe, expect, it } from 'vitest';
import { compute, FitEngineInput, FitPolicyInput } from '../../src/services/fit/FitEngine';
import { classifyGaps, GapCvContext, GapRequirementContext, withRequirementFixed } from '../../src/services/fit/GapClassifier';

const POLICY: FitPolicyInput = {
  groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
  matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
  recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
  evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
  seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
  bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
  blockerWeightThreshold: 0.8,
};
const ASOF = 2026;

function engineInput(overrides: Partial<FitEngineInput>): FitEngineInput {
  return {
    cvSkills: [],
    requirements: [],
    skillGraph: {},
    policy: POLICY,
    seniorityDelta: null,
    domainMatch: null,
    asOfYear: ASOF,
    ...overrides,
  };
}

const emptyCv: GapCvContext = { skills: [], experiences: [], projects: [] };

function run(input: FitEngineInput, cv: GapCvContext = emptyCv, confirmations = {}) {
  const requirements: GapRequirementContext[] = input.requirements.map((r) => ({
    id: r.id,
    necessity: r.necessity,
    category: 'TECH',
    skillIds: r.skillIds,
  }));
  const result = compute(input);
  return { result, actions: classifyGaps({ engineInput: input, result, requirements, cv, confirmations }) };
}

describe('GapClassifier — honesty rules', () => {
  const input = engineInput({
    cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
    requirements: [
      { id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 },
      { id: 'REQ-02', skillIds: ['docker'], necessity: 'MUST', minYears: null, weight: 1 },
    ],
  });

  it('asks the user to CONFIRM a requirement the CV does not show, instead of telling them to add it', () => {
    const { actions } = run(input);
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ requirementId: 'REQ-02', type: 'CONFIRM', targetSkillId: 'docker' });
  });

  it('turns CONFIRM into SURFACE after "HAVE" and into LEARN after "NOT_HAVE"', () => {
    expect(run(input, emptyCv, { 'REQ-02': 'HAVE' }).actions[0].type).toBe('SURFACE');
    expect(run(input, emptyCv, { 'REQ-02': 'NOT_HAVE' }).actions[0].type).toBe('LEARN');
  });

  it('never emits an action for a MET requirement', () => {
    const { actions } = run(input);
    expect(actions.some((a) => a.requirementId === 'REQ-01')).toBe(false);
  });
});

describe('GapClassifier — action types', () => {
  it('RENAME for a hierarchy match (CV says React Hooks, JD says React)', () => {
    const { actions } = run(
      engineInput({
        cvSkills: [{ skillId: 'react-hooks', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
        skillGraph: { 'react-hooks': { ancestors: ['react'], relatedIds: [] } },
      })
    );
    expect(actions[0]).toMatchObject({ type: 'RENAME', matchedSkillId: 'react-hooks', targetSkillId: 'react' });
  });

  it('CONFIRM (not RENAME) when the CV only shows the parent skill — React is not Next.js (FIT-v2.8)', () => {
    const input = engineInput({
      cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
      requirements: [{ id: 'REQ-01', skillIds: ['next'], necessity: 'MUST', minYears: null, weight: 1 }],
      skillGraph: { next: { ancestors: ['react'], relatedIds: [] }, react: { ancestors: [], relatedIds: [] } },
    });
    expect(run(input).actions[0]).toMatchObject({ type: 'CONFIRM', matchedSkillId: 'react', targetSkillId: 'next' });
    expect(run(input, undefined, { 'REQ-01': 'HAVE' }).actions[0].type).toBe('SURFACE');
    expect(run(input, undefined, { 'REQ-01': 'NOT_HAVE' }).actions[0].type).toBe('LEARN');
  });

  it('RENAME targets the parent the CV skill really belongs to when the requirement lists several skills', () => {
    const { actions } = run(
      engineInput({
        cvSkills: [{ skillId: 'postgres', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['mongodb', 'sql'], necessity: 'MUST', minYears: null, weight: 1 }],
        skillGraph: { postgres: { ancestors: ['sql'], relatedIds: [] } },
      })
    );
    expect(actions[0]).toMatchObject({ type: 'RENAME', targetSkillId: 'sql' });
  });

  it('CONFIRM (not RENAME) for a merely related skill — Vue is not React', () => {
    const { actions } = run(
      engineInput({
        cvSkills: [{ skillId: 'vue', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
        skillGraph: { vue: { ancestors: [], relatedIds: ['react'] } },
      })
    );
    expect(actions[0].type).toBe('CONFIRM');
  });

  it('SURFACE for a skill only listed in the Skills section, pointing at where it is listed', () => {
    const cv: GapCvContext = {
      skills: [{ skillId: 'docker', source: 'SKILL_SECTION' }],
      experiences: [{ title: 'Backend dev', skillIds: ['node'], hasQuantifiedImpact: true }],
      projects: [],
    };
    const { actions } = run(
      engineInput({
        cvSkills: [{ skillId: 'docker', evidence: 'INFERRED', yearsUsed: null, lastUsedYear: null, strength: 0.2 }],
        requirements: [{ id: 'REQ-01', skillIds: ['docker'], necessity: 'MUST', minYears: null, weight: 1 }],
      }),
      cv
    );
    expect(actions[0].type).toBe('SURFACE');
    expect(actions[0].locations).toEqual([{ kind: 'SKILL_SECTION', index: 0, title: 'Kỹ năng' }]);
  });

  it('QUANTIFY for an experience that uses a MUST skill but states no measurable result', () => {
    const cv: GapCvContext = {
      skills: [{ skillId: 'react', source: 'EXPERIENCE' }],
      experiences: [{ title: 'Frontend dev', skillIds: ['react'], hasQuantifiedImpact: false }],
      projects: [],
    };
    const { actions } = run(
      engineInput({
        cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
      }),
      cv
    );
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ type: 'QUANTIFY', estimatedGain: 0 });
    expect(actions[0].locations[0]).toMatchObject({ kind: 'EXPERIENCE', index: 0 });
  });
});

describe('GapClassifier — what-if gain', () => {
  it('reports the exact score gain from re-running FitEngine with the gap fixed, sorted by gain', () => {
    const input = engineInput({
      cvSkills: [],
      requirements: [
        { id: 'REQ-01', skillIds: ['docker'], necessity: 'NICE', minYears: null, weight: 0.5 },
        { id: 'REQ-02', skillIds: ['node'], necessity: 'MUST', minYears: null, weight: 1 },
      ],
    });
    const { result, actions } = run(input);
    expect(actions.map((a) => a.requirementId)).toEqual(['REQ-02', 'REQ-01']);
    for (const action of actions) {
      const fixed = compute(withRequirementFixed(input, action.requirementId, action.targetSkillId));
      expect(action.estimatedGain).toBe(fixed.score - result.score);
      expect(action.projectedScore).toBe(fixed.score);
    }
    expect(actions[0].estimatedGain).toBeGreaterThan(actions[1].estimatedGain);
  });

  it('fixes a non-skill requirement by setting its preset match to 1', () => {
    const input = engineInput({
      requirements: [
        { id: 'REQ-01', skillIds: [], necessity: 'MUST', minYears: null, weight: 1, presetMatch: 0, presetReasonCode: 'NOT_FOUND' },
      ],
    });
    const { actions } = run(input);
    expect(actions[0].type).toBe('CONFIRM');
    expect(actions[0].projectedScore).toBe(100);
  });
});
