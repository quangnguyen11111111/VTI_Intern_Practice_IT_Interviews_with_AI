// Tác dụng: Kiểm thử FITJ-5: ba tham số policy mới của FitEngine (MUST yếu nhất, cách xử lý blocker, m từng mức người
//   phán; mặc định giữ đúng cách chấm cũ), schema PATCH của admin, và bộ học trọng số (ràng buộc, học lại được trọng số
//   đã dùng để sinh nhãn, kiểm chéo bỏ-một-JD không nhìn JD bị bỏ, cùng hạt giống cùng kết quả), và tạo bản nháp chép
//   đủ trọng số (kể cả plusBonusMax trước đây bị bỏ sót).
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { FitPolicyAdminController } from '../../src/controllers/admin-fit-policy.controller';
import { IFitPolicyRepository } from '../../src/repositories/interfaces/IFitPolicyRepository';
import { compute, FitEngineInput, FitPolicyInput } from '../../src/services/fit/FitEngine';
import {
  caseInput,
  crossValidateByJd,
  feasible,
  learnPolicy,
  LearnCase,
  policyFromTheta,
  scoreCases,
  thetaFromPolicy,
} from '../../src/services/fit/fit-weight-learning';
import { updateFitPolicyBodySchema } from '../../src/validators/fit-policy.validator';

const POLICY: FitPolicyInput = {
  groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
  matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
  recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
  evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
  seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
  bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
  blockerWeightThreshold: 0.8,
  plusBonusMax: 5,
};

const skill = (skillId: string) => ({ skillId, evidence: 'EXPLICIT' as const, yearsUsed: 3, lastUsedYear: 2026, strength: 1 });
const must = (id: string, skillIds: string[]) => ({ id, skillIds, necessity: 'MUST' as const, minYears: null, weight: 1 });

/** 3 MUST: hai cái CV có, một cái (stack chính) chỉ có kỹ năng liên quan / không có. */
function input(cvSkillIds: string[], extra: Partial<FitEngineInput> = {}): Omit<FitEngineInput, 'policy'> {
  return {
    cvSkills: cvSkillIds.map(skill),
    requirements: [must('R1', ['react']), must('R2', ['html']), must('R3', ['git'])],
    skillGraph: { vue: { ancestors: [], relatedIds: ['react'] }, react: { ancestors: [], relatedIds: ['vue'] } },
    seniorityDelta: null,
    domainMatch: null,
    asOfYear: 2026,
    ...extra,
  };
}

describe('FITJ-5 tham số policy mới của FitEngine', () => {
  it('mặc định (không có trường mới) cho đúng điểm như trước', () => {
    const base = compute({ ...input(['vue', 'html', 'git']), policy: POLICY });
    const explicit = compute({
      ...input(['vue', 'html', 'git']),
      policy: { ...POLICY, mustWeakestWeight: 0, blockerMode: 'DOWNGRADE_BAND', judgeLevelMatch: { DU: 1, MOT_PHAN: 0.6, CHUYEN_DOI: 0.45 } },
    });
    expect(explicit).toEqual(base);
  });

  it('mustWeakestWeight kéo độ phủ MUST về phía yêu cầu yếu nhất', () => {
    const avg = compute({ ...input(['vue', 'html', 'git']), policy: POLICY });
    const weakest = compute({ ...input(['vue', 'html', 'git']), policy: { ...POLICY, mustWeakestWeight: 0.5 } });
    const mean = (0.45 + 1 + 1) / 3;
    expect(avg.mustCoverage).toBeCloseTo(mean, 5);
    expect(weakest.mustCoverage).toBeCloseTo(0.5 * mean + 0.5 * 0.45, 5);
    expect(weakest.score).toBeLessThan(avg.score);
  });

  it('blockerMode NONE giữ band theo điểm nhưng vẫn báo hasBlocker', () => {
    const down = compute({ ...input(['html', 'git']), policy: POLICY });
    const none = compute({ ...input(['html', 'git']), policy: { ...POLICY, blockerMode: 'NONE' } });
    expect(down.hasBlocker).toBe(true);
    expect(none.hasBlocker).toBe(true);
    expect(none.score).toBe(down.score);
    expect(none.band).toBe('MODERATE');
    expect(down.band).toBe('STRETCH');
  });

  it('judgeLevelMatch của policy thay m mặc định của từng mức người phán', () => {
    const judged = input(['html', 'git']);
    judged.requirements = judged.requirements.map((r) =>
      r.id === 'R1' ? { ...r, judged: { level: 'CHUYEN_DOI' as const, listedOnly: false } } : r
    );
    const byDefault = compute({ ...judged, policy: POLICY });
    const tuned = compute({ ...judged, policy: { ...POLICY, judgeLevelMatch: { DU: 1, MOT_PHAN: 0.5, CHUYEN_DOI: 0.2 } } });
    expect(byDefault.breakdown[0].matchStrength).toBe(0.45);
    expect(tuned.breakdown[0].matchStrength).toBe(0.2);
  });

  it('schema PATCH admin nhận trường mới và chặn mức người phán không giảm dần', () => {
    expect(updateFitPolicyBodySchema.safeParse({ mustWeakestWeight: 0.3, blockerMode: 'NONE' }).success).toBe(true);
    expect(updateFitPolicyBodySchema.safeParse({ judgeLevelMatch: { DU: 1, MOT_PHAN: 0.5, CHUYEN_DOI: 0.3 } }).success).toBe(true);
    expect(updateFitPolicyBodySchema.safeParse({ judgeLevelMatch: { DU: 0.5, MOT_PHAN: 0.6, CHUYEN_DOI: 0.3 } }).success).toBe(false);
    expect(updateFitPolicyBodySchema.safeParse({ mustWeakestWeight: 1.5 }).success).toBe(false);
  });
});

/** Bộ cặp nhân tạo: nhãn sinh từ CHÍNH FitEngine với một policy "đích", để biết bộ học có tìm lại được không. */
function syntheticCases(target: FitPolicyInput): LearnCase[] {
  const cvs = [['react', 'html', 'git'], ['vue', 'html', 'git'], ['html', 'git'], ['react', 'git'], ['vue'], ['react', 'html']];
  const cases: LearnCase[] = [];
  ['JD1', 'JD2', 'JD3'].forEach((jdId) =>
    cvs.forEach((cv, i) => {
      const caseIn = input(cv);
      cases.push({ pairId: `${jdId}-${i}`, jdId, label: compute({ ...caseIn, policy: target }).score, input: caseIn });
    })
  );
  return cases;
}

describe('FITJ-5 bộ học trọng số', () => {
  it('ràng buộc: MUST phải nặng hơn NICE, liên quan không vượt cha/con', () => {
    const theta = thetaFromPolicy(POLICY);
    expect(feasible(theta)).toBe(true);
    expect(feasible({ ...theta, must: 0.45, domain: 0 })).toBe(false); // NICE 0,55 > MUST
    expect(feasible({ ...theta, related: 0.8, hierarchy: 0.6 })).toBe(false);
    const policy = policyFromTheta(POLICY, { ...theta, must: 0.8, domain: 0.05 });
    expect(policy.groupWeights.nice).toBeCloseTo(0.15, 6);
  });

  it('nhãn sinh từ policy có mustWeakestWeight 0,5 → học lại được, sai số gần 0, còn policy gốc thì sai', () => {
    const target = { ...POLICY, mustWeakestWeight: 0.5 };
    const cases = syntheticCases(target);
    const learned = learnPolicy(cases, POLICY, { params: ['weakest'], lambda: 0.01, restarts: 0 });
    expect(learned.theta.weakest).toBeCloseTo(0.5, 2);
    expect(learned.train.mae).toBeLessThan(0.6);
    const before = scoreCases(cases, POLICY).reduce((s, c) => s + Math.abs(c.score - c.label), 0) / cases.length;
    expect(before).toBeGreaterThan(2);
  });

  it('cùng hạt giống → cùng kết quả; kiểm chéo không học trên JD bị bỏ ra', () => {
    const cases = syntheticCases({ ...POLICY, mustWeakestWeight: 0.3 });
    const options = { params: ['weakest', 'must'] as const, lambda: 0.1, restarts: 2, seed: 7 };
    const a = learnPolicy(cases, POLICY, { ...options, params: [...options.params] });
    const b = learnPolicy(cases, POLICY, { ...options, params: [...options.params] });
    expect(a.theta).toEqual(b.theta);
    const folds = crossValidateByJd(cases, cases, POLICY, { ...options, params: [...options.params] });
    expect(folds.map((f) => f.heldOutJd)).toEqual(['JD1', 'JD2', 'JD3']);
    for (const fold of folds) expect(fold.predictions.every((p) => p.pairId.startsWith(fold.heldOutJd))).toBe(true);
  });

  it('caseInput gắn phán quyết đã lưu vào đúng yêu cầu, không gắn khi chấm bằng công thức', () => {
    const saved = { jdId: 'JD1', input: input(['html']), judgments: [{ requirementId: 'R1', level: 'MOT_PHAN' as const, listedOnly: false }] };
    expect(caseInput(saved, false).requirements[0].judged).toBeUndefined();
    expect(caseInput(saved, true).requirements[0].judged).toEqual({ level: 'MOT_PHAN', listedOnly: false });
    expect(caseInput(saved, true).requirements[1].judged).toBeUndefined();
  });
});

describe('FITJ-5: tạo bản nháp FitPolicy', () => {
  const runCreateDraft = async (latest: Record<string, unknown>) => {
    let created: Record<string, unknown> | null = null;
    const repo = {
      find: async () => [latest],
      create: async (doc: Record<string, unknown>) => {
        created = doc;
        return doc;
      },
    } as unknown as IFitPolicyRepository;
    const controller = new FitPolicyAdminController(repo);
    await new Promise<void>((resolve, reject) => {
      const res = { status: () => res, json: () => resolve() };
      controller.createDraft({ user: { _id: 'admin-1' } } as never, res as never, reject);
    });
    return created as unknown as Record<string, unknown>;
  };
  const base = { ...POLICY, version: 3, necessityDefaultWeight: { MUST: 1, NICE: 0.5, PLUS: 0.25 }, enabledCvRules: ['CV-R01'] };

  it('chép plusBonusMax và ba trường FITJ-5 của bản mới nhất', async () => {
    const draft = await runCreateDraft({
      ...base,
      plusBonusMax: 8,
      mustWeakestWeight: 0.3,
      blockerMode: 'NONE',
      judgeLevelMatch: { DU: 0.9, MOT_PHAN: 0.5, CHUYEN_DOI: 0.4 },
    });
    expect(draft.version).toBe(4);
    expect(draft.status).toBe('DRAFT');
    expect(draft.plusBonusMax).toBe(8);
    expect(draft.mustWeakestWeight).toBe(0.3);
    expect(draft.blockerMode).toBe('NONE');
    expect(draft.judgeLevelMatch).toEqual({ DU: 0.9, MOT_PHAN: 0.5, CHUYEN_DOI: 0.4 });
  });

  it('policy cũ chưa có trường FITJ-5 thì để trống (schema điền mặc định = cách chấm cũ)', async () => {
    const draft = await runCreateDraft(base);
    expect(draft).not.toHaveProperty('mustWeakestWeight');
    expect(draft).not.toHaveProperty('blockerMode');
    expect(draft).not.toHaveProperty('judgeLevelMatch');
  });
});
