// Tác dụng: Kiểm thử công thức chấm điểm độ phù hợp CV ↔ JD.
import { describe, expect, it } from 'vitest';
import { compute, FitEngineInput, FitPolicyInput } from '../../src/services/fit/FitEngine';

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

describe('FitEngine.compute — v2 non-skill requirements and PLUS bonus', () => {
  const react = { skillId: 'react', evidence: 'EXPLICIT' as const, yearsUsed: 3, lastUsedYear: ASOF, strength: 1 };

  it('marks a requirement with no skillIds and no preset as UNVERIFIABLE: no coverage penalty, no blocker', () => {
    const result = compute(
      baseInput({
        cvSkills: [react],
        requirements: [
          { id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 },
          { id: 'REQ-02', skillIds: [], necessity: 'MUST', minYears: null, weight: 1, presetReasonCode: 'UNVERIFIABLE_SOFT' },
        ],
      })
    );
    expect(result.breakdown[1]).toMatchObject({ status: 'UNVERIFIABLE', reasonCode: 'UNVERIFIABLE_SOFT' });
    expect(result.mustCoverage).toBe(1);
    expect(result.hasBlocker).toBe(false);
  });

  it('scores a non-skill requirement from its preset match, and a preset of 0 can still be a blocker', () => {
    const result = compute(
      baseInput({
        cvSkills: [react],
        requirements: [
          { id: 'REQ-01', skillIds: ['react'], necessity: 'MUST', minYears: null, weight: 1 },
          { id: 'REQ-02', skillIds: [], necessity: 'MUST', minYears: null, weight: 1, presetMatch: 0 },
        ],
      })
    );
    expect(result.breakdown[1]).toMatchObject({ status: 'MISSING', reasonCode: 'NOT_FOUND' });
    expect(result.mustCoverage).toBeCloseTo(0.5, 5);
    expect(result.hasBlocker).toBe(true);
  });

  it('a missing PLUS requirement never lowers the score; a met one adds at most plusBonusMax', () => {
    const must = { id: 'REQ-01', skillIds: ['react'], necessity: 'MUST' as const, minYears: null, weight: 1 };
    const plus = { id: 'REQ-02', skillIds: ['graphql'], necessity: 'PLUS' as const, minYears: null, weight: 0.25 };
    const withoutPlus = compute(baseInput({ cvSkills: [react], requirements: [must], domainMatch: 0 }));
    const plusMissing = compute(baseInput({ cvSkills: [react], requirements: [must, plus], domainMatch: 0 }));
    const plusMet = compute(
      baseInput({
        cvSkills: [react, { ...react, skillId: 'graphql' }],
        requirements: [must, plus],
        domainMatch: 0,
        policy: { ...POLICY, plusBonusMax: 5 },
      })
    );
    expect(plusMissing.score).toBe(withoutPlus.score);
    expect(plusMissing.plusCoverage).toBe(0);
    expect(plusMet.score).toBe(withoutPlus.score + 5);
    expect(withoutPlus.plusCoverage).toBeNull();
  });
});

describe('FitEngine.compute — recommended practice mode', () => {
  // INFERRED (0.8) x older (0.75) = 0.6 -> PARTIAL: the skill is there but not clearly shown.
  const partial = (skillId: string) => ({ skillId, evidence: 'INFERRED' as const, yearsUsed: 3, lastUsedYear: 2018, strength: 1 });
  const met = (skillId: string) => ({ skillId, evidence: 'EXPLICIT' as const, yearsUsed: 3, lastUsedYear: ASOF, strength: 1 });
  const must = (id: string, skillId: string) => ({ id, skillIds: [skillId], necessity: 'MUST' as const, minYears: null, weight: 1 });

  it('recommends TARGET when most MUST requirements are clearly met', () => {
    const result = compute(
      baseInput({ cvSkills: [met('a'), met('b'), partial('c')], requirements: [must('REQ-01', 'a'), must('REQ-02', 'b'), must('REQ-03', 'c')] })
    );
    expect(['STRONG', 'MODERATE']).toContain(result.band);
    expect(result.recommendedMode).toBe('TARGET');
  });

  it('recommends GAP_FOCUSED when the band is fine but most MUST requirements are only partially shown', () => {
    const result = compute(
      baseInput({ cvSkills: [met('a'), partial('b'), partial('c')], requirements: [must('REQ-01', 'a'), must('REQ-02', 'b'), must('REQ-03', 'c')] })
    );
    expect(['STRONG', 'MODERATE']).toContain(result.band);
    expect(result.recommendedMode).toBe('GAP_FOCUSED');
  });
});

describe('FitEngine.compute — F-05 kỹ năng chỉ được liệt kê (listedOnly)', () => {
  const docker = (listedOnly?: boolean) => ({
    skillId: 'docker',
    evidence: 'EXPLICIT' as const,
    yearsUsed: 3,
    lastUsedYear: ASOF,
    strength: 1,
    listedOnly,
  });
  const mustDocker = { id: 'REQ-01', skillIds: ['docker'], necessity: 'MUST' as const, minYears: null, weight: 1 };

  it('kỹ năng chỉ liệt kê: m × 0,5, trần dưới ngưỡng PARTIAL → WEAK_EVIDENCE, lý do LISTED_ONLY', () => {
    const used = compute(baseInput({ cvSkills: [docker(false)], requirements: [mustDocker] }));
    const listed = compute(baseInput({ cvSkills: [docker(true)], requirements: [mustDocker] }));
    expect(used.breakdown[0].status).toBe('MET');
    expect(used.breakdown[0].matchStrength).toBe(1);
    // m = 1 × 0,5 = 0,5 nhưng bị trần 0,49 → không lên được PARTIAL.
    expect(listed.breakdown[0].matchStrength).toBe(0.49);
    expect(listed.breakdown[0].status).toBe('WEAK_EVIDENCE');
    expect(listed.breakdown[0].reasonCode).toBe('LISTED_ONLY');
    expect(listed.score).toBeLessThan(used.score);
  });

  it('không truyền listedOnly = có bằng chứng (giữ hành vi cũ)', () => {
    const legacy = compute(baseInput({ cvSkills: [docker(undefined)], requirements: [mustDocker] }));
    expect(legacy.breakdown[0].status).toBe('MET');
    expect(legacy.breakdown[0].reasonCode).toBe('MATCHED');
  });

  it('MUST trọng số cao chỉ được liệt kê vẫn là blocker: nhồi kỹ năng không nâng được band', () => {
    const missing = compute(baseInput({ cvSkills: [], requirements: [mustDocker] }));
    const listed = compute(baseInput({ cvSkills: [docker(true)], requirements: [mustDocker] }));
    expect(missing.hasBlocker).toBe(true);
    expect(listed.hasBlocker).toBe(true);
    const used = compute(baseInput({ cvSkills: [docker(false)], requirements: [mustDocker] }));
    expect(used.hasBlocker).toBe(false);
  });

  it('nhồi 3 kỹ năng chỉ liệt kê không vượt được 1 kỹ năng dùng thật (ca tái hiện của báo cáo kiểm thử)', () => {
    const requirements = [
      { id: 'R-NODE', skillIds: ['node'], necessity: 'MUST' as const, minYears: null, weight: 1 },
      { id: 'R-DOCKER', skillIds: ['docker'], necessity: 'MUST' as const, minYears: null, weight: 1 },
      { id: 'R-K8S', skillIds: ['k8s'], necessity: 'NICE' as const, minYears: null, weight: 0.5 },
      { id: 'R-REDIS', skillIds: ['redis'], necessity: 'NICE' as const, minYears: null, weight: 0.5 },
    ];
    const skill = (skillId: string, listedOnly: boolean) => ({
      skillId,
      evidence: 'EXPLICIT' as const,
      yearsUsed: null,
      lastUsedYear: null,
      strength: 0.41,
      listedOnly,
    });
    const node = skill('node', false);
    const realDocker = compute(baseInput({ cvSkills: [node, skill('docker', false)], requirements }));
    const stuffed = compute(
      baseInput({ cvSkills: [node, skill('docker', true), skill('k8s', true), skill('redis', true)], requirements })
    );
    expect(stuffed.score).toBeLessThan(realDocker.score);
    expect(stuffed.breakdown.filter((b) => b.reasonCode === 'LISTED_ONLY')).toHaveLength(3);
  });

  it('kỹ năng dùng thật qua quan hệ cha-con vẫn được chọn nếu cho m lớn hơn bản chỉ liệt kê', () => {
    const result = compute(
      baseInput({
        cvSkills: [docker(true), { ...docker(false), skillId: 'docker-compose' }],
        requirements: [mustDocker],
        skillGraph: { 'docker-compose': { ancestors: ['docker'], relatedIds: [] } },
      })
    );
    // HIERARCHY 0,7 > 0,49 của bản chỉ liệt kê.
    expect(result.breakdown[0].matchedSkillId).toBe('docker-compose');
    expect(result.breakdown[0].matchVia).toBe('HIERARCHY');
  });
});

describe('FitEngine.compute — JD khong co MUST (F-17.1)', () => {
  const java = { skillId: 'java', evidence: 'EXPLICIT' as const, yearsUsed: 5, lastUsedYear: ASOF, strength: 1 };
  const niceOnly = [
    { id: 'REQ-01', skillIds: ['react'], necessity: 'NICE' as const, minYears: null, weight: 0.5 },
    { id: 'REQ-02', skillIds: ['typescript'], necessity: 'NICE' as const, minYears: null, weight: 0.5 },
  ];

  it('CV khong khop gi voi JD chi co NICE thi khong con duoc 70 diem nhom MUST', () => {
    const result = compute(baseInput({ cvSkills: [java], requirements: niceOnly }));
    expect(result.mustCoverage).toBe(0);
    expect(result.score).toBeLessThan(35);
    expect(result.band).toBe('MISMATCH');
  });

  it('CV khop du JD chi co NICE van duoc diem cao (MUST lay theo do phu NICE)', () => {
    const react = { ...java, skillId: 'react' };
    const ts = { ...java, skillId: 'typescript' };
    const result = compute(baseInput({ cvSkills: [react, ts], requirements: niceOnly }));
    expect(result.mustCoverage).toBe(result.niceCoverage);
    expect(result.score).toBeGreaterThanOrEqual(75);
  });

  it('FITNICE-1: JD chi co MUST (+ PLUS), khong NICE: NICE lay theo do phu MUST, khong con 20 diem cho khong', () => {
    const mustOnly = [
      { id: 'REQ-01', skillIds: ['react'], necessity: 'MUST' as const, minYears: null, weight: 1 },
      { id: 'REQ-02', skillIds: ['aws'], necessity: 'PLUS' as const, minYears: null, weight: 0.25 },
    ];
    const none = compute(baseInput({ cvSkills: [java], requirements: mustOnly }));
    expect(none.mustCoverage).toBe(0);
    expect(none.niceCoverage).toBe(0);
    expect(none.score).toBe(10); // chi con 10 diem domain (domainMatch null = 1)

    const react = { ...java, skillId: 'react' };
    const full = compute(baseInput({ cvSkills: [react], requirements: mustOnly }));
    expect(full.niceCoverage).toBe(full.mustCoverage);
    expect(full.score).toBe(100);
  });

  it('JD chi co PLUS (khong MUST, khong NICE) giu hanh vi cu: nhom rong tinh la phu du', () => {
    const result = compute(
      baseInput({ requirements: [{ id: 'REQ-01', skillIds: ['aws'], necessity: 'PLUS', minYears: null, weight: 0.25 }] })
    );
    expect(result.mustCoverage).toBe(1);
  });
});
