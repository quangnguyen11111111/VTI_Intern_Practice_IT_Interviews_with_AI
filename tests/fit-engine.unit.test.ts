import { describe, expect, it } from 'vitest';
import { compute, FitEngineInput, FitPolicyInput } from '../src/services/fit/FitEngine';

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

function baseInput(overrides: Partial<FitEngineInput> = {}): FitEngineInput {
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

describe('FitEngine.compute', () => {
  it('scores mustCoverage = 1 when all MUST requirements are MET', () => {
    const result = compute(
      baseInput({
        cvSkills: [
          { skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 },
        ],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
      })
    );
    expect(result.mustCoverage).toBe(1);
    expect(result.breakdown[0].status).toBe('MET');
  });

  it('drops the band by exactly one step when a high-weight MUST requirement is missing (blocker)', () => {
    const withoutBlocker = compute(
      baseInput({
        cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [
          { id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 },
          { id: 'REQ-02', skillIds: ['node'], necessity: 'MUST', minYears: null, weight: 1 },
        ],
      })
    );
    expect(withoutBlocker.hasBlocker).toBe(true);

    const bandOrder = ['STRONG', 'MODERATE', 'STRETCH', 'MISMATCH'];
    const unblockedBandIndex = bandOrder.indexOf(
      withoutBlocker.score >= POLICY.bands.STRONG
        ? 'STRONG'
        : withoutBlocker.score >= POLICY.bands.MODERATE
          ? 'MODERATE'
          : withoutBlocker.score >= POLICY.bands.STRETCH
            ? 'STRETCH'
            : 'MISMATCH'
    );
    const actualBandIndex = bandOrder.indexOf(withoutBlocker.band);
    expect(actualBandIndex).toBe(Math.min(unblockedBandIndex + 1, bandOrder.length - 1));
  });

  it('computes yearsFit = min(y/min, 1) — 1 year against a 3-year requirement is PARTIAL with YEARS_SHORT', () => {
    const result = compute(
      baseInput({
        cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 1, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: 3, weight: 1 }],
      })
    );
    expect(result.breakdown[0].reasonCode).toBe('YEARS_SHORT');
    expect(result.breakdown[0].matchStrength).toBeCloseTo((1 / 3) * (0.5 + 0.5), 5);
  });

  it('applies evidenceFactor from policy based on EXPLICIT vs INFERRED', () => {
    const explicit = compute(
      baseInput({
        cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: null, lastUsedYear: null, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
      })
    );
    const inferred = compute(
      baseInput({
        cvSkills: [{ skillId: 'react', evidence: 'INFERRED', yearsUsed: null, lastUsedYear: null, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
      })
    );
    expect(explicit.breakdown[0].matchStrength).toBeGreaterThan(inferred.breakdown[0].matchStrength);
  });

  it('an empty NICE group does not penalize the score (coverage = 1)', () => {
    const result = compute(
      baseInput({
        cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
      })
    );
    expect(result.niceCoverage).toBe(1);
  });

  it('gives partial credit through HIERARCHY and RELATED matches', () => {
    const hierarchy = compute(
      baseInput({
        cvSkills: [{ skillId: 'react-hooks', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
        skillGraph: { 'react-hooks': { ancestors: ['react'], relatedIds: [] } },
      })
    );
    expect(hierarchy.breakdown[0].matchVia).toBe('HIERARCHY');
    expect(hierarchy.breakdown[0].matchStrength).toBeCloseTo(POLICY.matchStrength.HIERARCHY, 5);

    const related = compute(
      baseInput({
        cvSkills: [{ skillId: 'vue', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
        skillGraph: { vue: { ancestors: [], relatedIds: ['react'] } },
      })
    );
    expect(related.breakdown[0].matchVia).toBe('RELATED');
    expect(related.breakdown[0].matchStrength).toBeCloseTo(POLICY.matchStrength.RELATED, 5);
  });

  it('is deterministic: 100 runs on the same input produce byte-identical output', () => {
    const input = baseInput({
      cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 2, lastUsedYear: ASOF - 1, strength: 0.7 }],
      requirements: [
        { id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: 3, weight: 1 },
        { id: 'REQ-02', skillIds: ['docker'], necessity: 'NICE', minYears: null, weight: 0.5 },
      ],
    });
    const first = JSON.stringify(compute(input));
    for (let i = 0; i < 100; i++) {
      expect(JSON.stringify(compute(input))).toBe(first);
    }
  });

  it('keeps old assessments stable when the policy changes (pure function of its inputs)', () => {
    const input = baseInput({
      cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
      requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
    });
    const originalResult = compute(input);

    const changedPolicy: FitPolicyInput = { ...POLICY, bands: { STRONG: 90, MODERATE: 70, STRETCH: 50 } };
    compute({ ...input, policy: changedPolicy });

    // Recomputing with the original policy again must reproduce the original result —
    // nothing about compute() depends on hidden/mutable state.
    expect(compute(input)).toEqual(originalResult);
  });
});

describe('FitEngine.compute — breakdown traceability', () => {
  const KNOWN_REASON_CODES = new Set([
    'NOT_FOUND',
    'YEARS_SHORT',
    'RELATED_ONLY',
    'STALE_SKILL',
    'ONLY_LISTED_NOT_USED',
    'MATCHED',
  ]);

  it('maps every breakdown row to exactly one requirementId and one known reasonCode', () => {
    const requirements: FitEngineInput['requirements'] = [
      { id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: 3, weight: 1 },
      { id: 'REQ-02', skillIds: ['docker'], necessity: 'NICE', minYears: null, weight: 0.5 },
      { id: 'REQ-03', skillIds: ['vue'], necessity: 'PLUS', minYears: null, weight: 0.25 },
    ];
    const result = compute(
      baseInput({
        cvSkills: [
          { skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 1, lastUsedYear: ASOF, strength: 0.7 },
        ],
        requirements,
      })
    );

    expect(result.breakdown).toHaveLength(requirements.length);

    const seenRequirementIds = new Set<string>();
    for (const row of result.breakdown) {
      expect(seenRequirementIds.has(row.requirementId), `duplicate requirementId ${row.requirementId}`).toBe(false);
      seenRequirementIds.add(row.requirementId);

      expect(typeof row.reasonCode).toBe('string');
      expect(row.reasonCode.length).toBeGreaterThan(0);
      expect(KNOWN_REASON_CODES.has(row.reasonCode), `unknown reasonCode ${row.reasonCode}`).toBe(true);
    }

    expect(seenRequirementIds).toEqual(new Set(requirements.map((r) => r.id)));
  });
});

describe('FitEngine.compute — recency factor bands', () => {
  it('applies withinYears3 when the skill was last used 2-3 years ago, and older beyond that', () => {
    const withinThreeYears = compute(
      baseInput({
        cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF - 3, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
      })
    );
    const older = compute(
      baseInput({
        cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF - 10, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
      })
    );
    expect(withinThreeYears.breakdown[0].matchStrength).toBeGreaterThan(older.breakdown[0].matchStrength);
    expect(older.breakdown[0].reasonCode).toBe('STALE_SKILL');
  });
});

describe('FitEngine.compute — seniority factor bands', () => {
  it('applies below1 when the candidate is exactly one level under the JD, and below2OrMore further below', () => {
    const oneLevelBelow = compute(
      baseInput({
        cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
        seniorityDelta: -1,
      })
    );
    const twoLevelsBelow = compute(
      baseInput({
        cvSkills: [{ skillId: 'react', evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: ASOF, strength: 1 }],
        requirements: [{ id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 }],
        seniorityDelta: -2,
      })
    );
    expect(oneLevelBelow.seniorityFactor).toBe(POLICY.seniorityFactor.below1);
    expect(twoLevelsBelow.seniorityFactor).toBe(POLICY.seniorityFactor.below2OrMore);
    expect(oneLevelBelow.score).toBeGreaterThan(twoLevelsBelow.score);
  });
});
