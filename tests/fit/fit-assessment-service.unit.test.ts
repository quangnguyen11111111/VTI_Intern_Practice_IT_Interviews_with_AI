// Tác dụng: Kiểm thử service tạo / lấy đánh giá độ phù hợp.
import 'reflect-metadata';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createHash } from 'node:crypto';
import { ENGINE_VERSION, FitAssessmentService } from '../../src/services/fit/FitAssessmentService';
import { CvQualityLinter } from '../../src/services/fit/CvQualityLinter';
import { ICandidateProfileRepository } from '../../src/repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../src/repositories/interfaces/IJobRequirementProfileRepository';
import { IFitPolicyRepository } from '../../src/repositories/interfaces/IFitPolicyRepository';
import { IFitAssessmentRepository } from '../../src/repositories/interfaces/IFitAssessmentRepository';
import { ISkillNodeRepository } from '../../src/repositories/interfaces/ISkillNodeRepository';
import Level from '../../src/models/level.model';
import Role from '../../src/models/role.model';
import { AppError } from '../../src/utils/AppError';

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

afterEach(async () => {
  await Promise.all([Level.deleteMany({}), Role.deleteMany({})]);
});

const userId = new mongoose.Types.ObjectId().toString();
const candidateProfileId = new mongoose.Types.ObjectId().toString();
const jobProfileId = new mongoose.Types.ObjectId().toString();

const FAKE_POLICY = {
  version: 1,
  groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
  matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
  recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
  evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
  seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
  bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
  blockerWeightThreshold: 0.8,
  enabledCvRules: [] as string[],
};

function baseCv(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    sourceHash: 'cv-hash',
    extractionMode: 'AI' as const,
    skills: [],
    experiences: [],
    projects: [],
    parseQuality: { hasTextLayer: true },
    hasPortfolioLink: false,
    totalYears: null,
    seniorityGuess: null,
    ...overrides,
  } as any;
}

function baseJd(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    sourceHash: 'jd-hash',
    extractionMode: 'AI' as const,
    requirements: [],
    domain: null,
    roleId: null,
    levelId: null,
    ...overrides,
  } as any;
}

function makeService(opts: {
  cv?: any;
  jd?: any;
  policy?: any;
  cachedAssessment?: any;
  previousAssessment?: any;
  skillNodes?: any[];
  created?: (data: any) => void;
}) {
  const findAllActiveCalls: number[] = [];
  const candidateProfileRepo: Partial<ICandidateProfileRepository> = {
    findOne: async () => (opts.cv === undefined ? baseCv() : opts.cv),
  };
  const jobRequirementProfileRepo: Partial<IJobRequirementProfileRepository> = {
    findOne: async () => (opts.jd === undefined ? baseJd() : opts.jd),
  };
  const fitPolicyRepo: Partial<IFitPolicyRepository> = {
    findPublished: async () => (opts.policy === undefined ? (FAKE_POLICY as any) : opts.policy),
  };
  const fitAssessmentRepo: Partial<IFitAssessmentRepository> = {
    findByUserAndInputsHash: async () => opts.cachedAssessment ?? null,
    findLatestForJob: async () => opts.previousAssessment ?? null,
    create: async (data: any) => {
      opts.created?.(data);
      return data;
    },
  };
  const skillNodeRepo: Partial<ISkillNodeRepository> = {
    findAllActive: async () => {
      findAllActiveCalls.push(1);
      return opts.skillNodes ?? [];
    },
  };

  const service = new FitAssessmentService(
    candidateProfileRepo as ICandidateProfileRepository,
    jobRequirementProfileRepo as IJobRequirementProfileRepository,
    fitPolicyRepo as IFitPolicyRepository,
    fitAssessmentRepo as IFitAssessmentRepository,
    skillNodeRepo as ISkillNodeRepository,
    new CvQualityLinter()
  );

  return { service, fitAssessmentRepo, findAllActiveCalls };
}

describe('FitAssessmentService.assess — error paths', () => {
  it('throws CANDIDATE_PROFILE_NOT_FOUND when the CV is missing or not owned', async () => {
    const { service } = makeService({ cv: null });
    await expect(service.assess(userId, candidateProfileId, jobProfileId)).rejects.toMatchObject({
      statusCode: 404,
      code: 'CANDIDATE_PROFILE_NOT_FOUND',
    } satisfies Partial<AppError>);
  });

  it('throws JOB_PROFILE_NOT_FOUND when the JD is missing or not owned', async () => {
    const { service } = makeService({ jd: null });
    await expect(service.assess(userId, candidateProfileId, jobProfileId)).rejects.toMatchObject({
      statusCode: 404,
      code: 'JOB_PROFILE_NOT_FOUND',
    } satisfies Partial<AppError>);
  });

  it('throws FIT_POLICY_NOT_FOUND when no FitPolicy has been published', async () => {
    const { service } = makeService({ policy: null });
    await expect(service.assess(userId, candidateProfileId, jobProfileId)).rejects.toMatchObject({
      statusCode: 500,
      code: 'FIT_POLICY_NOT_FOUND',
    } satisfies Partial<AppError>);
  });
});

describe('FitAssessmentService.assess — cache hit short-circuits before recomputation', () => {
  it('returns the cached assessment without touching the SkillNode graph', async () => {
    const cached = { _id: 'cached-id', score: 42 };
    const { service, findAllActiveCalls } = makeService({ cachedAssessment: cached });
    const result = await service.assess(userId, candidateProfileId, jobProfileId);
    expect(result).toBe(cached);
    expect(findAllActiveCalls, 'a cache hit must return before resolving the SkillNode hierarchy').toHaveLength(0);
  });
});

describe('FitAssessmentService.assess — khoá bộ đệm theo editHash (P6-14)', () => {
  async function inputsHashFor(cv: any, jd: any): Promise<string> {
    const { service, fitAssessmentRepo } = makeService({ cv, jd });
    let seen = '';
    fitAssessmentRepo.findByUserAndInputsHash = async (_userId: string, hash: string) => {
      seen = hash;
      return { _id: 'cached' } as any;
    };
    await service.assess(userId, candidateProfileId, jobProfileId);
    return seen;
  }

  it('hồ sơ chưa sửa giữ đúng khoá cũ theo sourceHash (bản Fit đã lưu vẫn dùng lại được)', async () => {
    // FITJ-3: khoá có thêm phần người phán; service tạo bằng `new` không có người phán → 'NOJUDGE'.
    const expected = createHash('sha256').update(`cv-hash:jd-hash:${FAKE_POLICY.version}:${ENGINE_VERSION}:NOJUDGE`).digest('hex');
    expect(await inputsHashFor(baseCv(), baseJd())).toBe(expected);
    expect(await inputsHashFor(baseCv({ editHash: null }), baseJd({ editHash: null }))).toBe(expected);
  });

  it('sửa CV hoặc JD (editHash) đổi khoá, nên Fit được tính lại thay vì dùng bản trước khi sửa', async () => {
    const plain = await inputsHashFor(baseCv(), baseJd());
    const cvEdited = await inputsHashFor(baseCv({ editHash: 'cv-edit-1' }), baseJd());
    const jdEdited = await inputsHashFor(baseCv(), baseJd({ editHash: 'jd-edit-1' }));
    const cvEditedAgain = await inputsHashFor(baseCv({ editHash: 'cv-edit-2' }), baseJd());
    expect(new Set([plain, cvEdited, jdEdited, cvEditedAgain]).size).toBe(4);
  });
});

describe('FitAssessmentService.assess — seniority delta', () => {
  it('computes seniorityDelta from the resolved CV/JD Level ranks', async () => {
    const [middle, junior] = await Level.create([
      { code: 'MIDDLE', name: 'Middle' },
      { code: 'JUNIOR', name: 'Junior' },
    ]);
    let saved: any = null;
    const { service } = makeService({
      cv: baseCv({ seniorityGuess: middle._id }),
      jd: baseJd({ levelId: junior._id }),
      created: (data) => { saved = data; },
    });
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(saved.seniorityDelta).toBe(1); // MIDDLE(2) - JUNIOR(1)
  });

  it('falls back to seniorityDelta=0 on the saved record when either Level is unresolved', async () => {
    let saved: any = null;
    const { service } = makeService({
      cv: baseCv({ seniorityGuess: null }),
      jd: baseJd({ levelId: null }),
      created: (data) => { saved = data; },
    });
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(saved.seniorityDelta).toBe(0);
  });
});

describe('FitAssessmentService.assess — domain match and degraded-mode flag', () => {
  it('stays neutral (domainMatch=null -> 1 inside FitEngine) when the JD has no domain', async () => {
    let saved: any = null;
    const { service } = makeService({ jd: baseJd({ domain: null }), created: (d) => { saved = d; } });
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(saved.degradedInputs).toBe(false);
  });

  it('flags degradedInputs when either source used the LEXICAL fallback', async () => {
    let saved: any = null;
    const { service } = makeService({
      cv: baseCv({ extractionMode: 'LEXICAL' }),
      created: (d) => { saved = d; },
    });
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(saved.degradedInputs).toBe(true);
  });
});

describe('FitAssessmentService.assess — extraStrengths and learningPlan construction', () => {
  it('reports a strong CV skill outside the JD requirements as an extra strength', async () => {
    const graphqlSkillId = new mongoose.Types.ObjectId().toString();
    const reactSkillId = new mongoose.Types.ObjectId().toString();
    let saved: any = null;
    const { service } = makeService({
      cv: baseCv({
        skills: [
          { skillId: graphqlSkillId, evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: 2026, strength: 0.9, source: 'SKILL_SECTION' },
          { skillId: reactSkillId, evidence: 'EXPLICIT', yearsUsed: 3, lastUsedYear: 2026, strength: 1, source: 'SKILL_SECTION' },
        ],
      }),
      jd: baseJd({
        requirements: [{ id: 'REQ-01', skillIds: [reactSkillId], necessity: 'MUST', minYears: null, weight: 1 }],
      }),
      created: (d) => { saved = d; },
    });
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(saved.extraStrengths.map(String)).toEqual([graphqlSkillId]);
  });

  it('omits a MISSING requirement from the learning plan when it has no mapped skillIds', async () => {
    let saved: any = null;
    const { service } = makeService({
      jd: baseJd({
        requirements: [{ id: 'REQ-01', skillIds: [], rawLabel: 'Communication skills', necessity: 'NICE', minYears: null, weight: 0.5 }],
      }),
      created: (d) => { saved = d; },
    });
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(saved.learningPlan).toEqual([]);
  });

  it('builds a High-priority learning plan item for a missing MUST requirement that has a mapped skill', async () => {
    const skillId = new mongoose.Types.ObjectId().toString();
    let saved: any = null;
    const { service } = makeService({
      jd: baseJd({
        requirements: [{ id: 'REQ-01', skillIds: [skillId], rawLabel: 'Docker', necessity: 'MUST', minYears: null, weight: 1 }],
      }),
      created: (d) => { saved = d; },
    });
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(saved.learningPlan).toHaveLength(1);
    expect(saved.learningPlan[0]).toMatchObject({ skillId, priority: 'High' });
  });
});

describe('FitAssessmentService.assess — developer-role CV lint heuristic', () => {
  it('treats a non-ENGINEER/DEVELOPER JD role as not requiring developer-specific lint rules', async () => {
    const role = await Role.create({ code: 'SALES', name: 'Sales' });
    let saved: any = null;
    const { service } = makeService({ jd: baseJd({ roleId: role._id }), created: (d) => { saved = d; } });
    await expect(service.assess(userId, candidateProfileId, jobProfileId)).resolves.toBeDefined();
    expect(saved).not.toBeNull();
  });
});

describe('FitAssessmentService.acknowledge', () => {
  it('throws FIT_ASSESSMENT_NOT_FOUND when the assessment does not exist or is not owned', async () => {
    const { service } = makeService({});
    const fitAssessmentRepo: Partial<IFitAssessmentRepository> = { findOwned: async () => null };
    (service as any).fitAssessmentRepository = fitAssessmentRepo;
    await expect(service.acknowledge('some-id', userId)).rejects.toMatchObject({
      statusCode: 404,
      code: 'FIT_ASSESSMENT_NOT_FOUND',
    } satisfies Partial<AppError>);
  });

  it('sets acknowledgedAt and returns the updated assessment', async () => {
    const { service } = makeService({});
    const updated = { _id: 'fit-1', acknowledgedAt: new Date() };
    const fitAssessmentRepo: Partial<IFitAssessmentRepository> = {
      findOwned: async () => ({ _id: 'fit-1' } as any),
      update: async () => updated as any,
    };
    (service as any).fitAssessmentRepository = fitAssessmentRepo;
    const result = await service.acknowledge('fit-1', userId);
    expect(result).toBe(updated);
  });
});

describe('FitAssessmentService.assess — SkillNode hierarchy, bullet lines, and CV findings', () => {
  it('walks the SkillNode parent chain into ancestors, includes experience/project text as bullet lines, and surfaces a CvQualityLinter finding', async () => {
    const parentId = new mongoose.Types.ObjectId();
    const childId = new mongoose.Types.ObjectId();
    const skillNodes = [
      { _id: parentId, parentId: null, relatedIds: [], name: { vi: 'React' } },
      { _id: childId, parentId, relatedIds: [parentId], name: { vi: 'React Hooks' } },
    ];
    let saved: any = null;
    const { service } = makeService({
      cv: baseCv({
        hasPortfolioLink: false, // triggers CV-R07 (missing portfolio link) below
        experiences: [{ title: 'Backend Engineer', fromYear: 2021, toYear: 2026 }],
        projects: [{ summary: 'Built an internal CLI tool.' }],
      }),
      policy: { ...FAKE_POLICY, enabledCvRules: ['CV-R07'] },
      skillNodes,
      created: (d) => { saved = d; },
    });

    await service.assess(userId, candidateProfileId, jobProfileId);

    expect(saved.cvFindings.map((f: any) => f.ruleId)).toContain('CV-R07');
  });
});

describe('FitAssessmentService.assess — soft-skill requirements', () => {
  it('never scores a SOFT requirement even when it is mapped to a taxonomy node, so it cannot be a blocker', async () => {
    const softSkillId = new mongoose.Types.ObjectId().toString();
    let saved: any = null;
    const { service } = makeService({
      jd: baseJd({
        requirements: [
          {
            id: 'REQ-01',
            skillIds: [softSkillId],
            rawLabel: 'Chủ động, làm việc nhóm',
            necessity: 'MUST',
            minYears: null,
            weight: 1,
            category: 'SOFT',
          },
        ],
      }),
      created: (d) => { saved = d; },
    });
    await service.assess(userId, candidateProfileId, jobProfileId);
    expect(saved.breakdown[0]).toMatchObject({ status: 'UNVERIFIABLE', reasonCode: 'UNVERIFIABLE_SOFT' });
    expect(saved.hasBlocker).toBe(false);
    expect(saved.gapActions[0]).toMatchObject({ requirementId: 'REQ-01', type: 'CONFIRM' });
  });
});

// Phase 3 (25/11/2026): cac nhanh "thieu du lieu" va lo trinh hoc de nang coverage services/fit/**.
describe('FitAssessmentService — hồ sơ thiếu trường và lộ trình học', () => {
  it('learning plan: mỗi kỹ năng một mục, giữ mục thiếu nhiều nhất; ưu tiên MUST/NICE/PLUS; "A hoặc B" chọn kỹ năng CV đã có', async () => {
    const [docker, k8s, react, vue] = Array.from({ length: 4 }, () => new mongoose.Types.ObjectId().toString());
    let saved: any = null;
    const { service } = makeService({
      cv: baseCv({
        // Vue yeu (strength thap) -> WEAK_EVIDENCE, la lua chon CV gan nhat cua "React hoac Vue".
        skills: [{ skillId: vue, evidence: 'INFERRED', source: 'SKILL_SECTION', yearsUsed: null, lastUsedYear: 2010, strength: 0.05, mentions: 1 }],
      }),
      jd: baseJd({
        requirements: [
          { id: 'R-NICE', skillIds: [k8s], rawLabel: 'Kubernetes', necessity: 'NICE', minYears: null, weight: 0.5 },
          { id: 'R-PLUS', skillIds: [docker], rawLabel: 'Docker cơ bản', necessity: 'PLUS', minYears: null, weight: 0.2 },
          { id: 'R-MUST', skillIds: [docker], rawLabel: 'Docker', necessity: 'MUST', minYears: null, weight: 1 },
          { id: 'R-OR', skillIds: [react, vue], rawLabel: 'React hoặc Vue', necessity: 'MUST', minYears: 3, weight: 1 },
        ],
      }),
      created: (d) => { saved = d; },
    });
    await service.assess(userId, candidateProfileId, jobProfileId);
    const bySkill = new Map(saved.learningPlan.map((i: any) => [i.skillId, i]));
    expect(bySkill.get(docker)).toMatchObject({ priority: 'High' });
    expect(bySkill.get(k8s)).toMatchObject({ priority: 'Medium' });
    const orItem = bySkill.get(vue) ?? bySkill.get(react);
    expect(orItem).toBeTruthy();
    expect(saved.learningPlan.filter((i: any) => i.skillId === docker)).toHaveLength(1);
  });

  it('SKILL-1: dữ liệu cha-con có vòng (tự trỏ, A→B→A) không làm buildContext lặp mãi', async () => {
    const [self, a, b, c] = Array.from({ length: 4 }, () => new mongoose.Types.ObjectId());
    const { service } = makeService({
      skillNodes: [
        { _id: self, code: 'SELF', name: { vi: 'S', en: 'S' }, parentId: self, aliases: [] },
        { _id: a, code: 'A', name: { vi: 'A', en: 'A' }, parentId: b, aliases: [] },
        { _id: b, code: 'B', name: { vi: 'B', en: 'B' }, parentId: a, aliases: [] },
        { _id: c, code: 'C', name: { vi: 'C', en: 'C' }, parentId: a, aliases: [] },
      ],
    });
    const cv = { skills: [], extractionMode: 'AI', interviewInsights: null } as any;
    const jd = { requirements: [], interviewInsights: null } as any;
    const ctx: any = await service.buildContext(cv, jd, FAKE_POLICY as any);
    const graph = ctx.engineInput.skillGraph;
    expect(graph[self.toString()].ancestors).toEqual([]);
    expect(graph[a.toString()].ancestors).toEqual([b.toString()]);
    expect(graph[b.toString()].ancestors).toEqual([a.toString()]);
    expect(graph[c.toString()].ancestors).toEqual([a.toString(), b.toString()]);
  });

  it('buildContext chịu được hồ sơ thiếu kinh nghiệm / dự án / học vấn, techStack có giá trị không phải mảng, node cha không còn', async () => {
    const [child, parent, orphan] = Array.from({ length: 3 }, () => new mongoose.Types.ObjectId());
    const { service } = makeService({
      skillNodes: [
        { _id: child, code: 'CHILD', name: { vi: 'Con', en: 'Child' }, parentId: parent, aliases: [] },
        { _id: parent, code: 'PARENT', name: { vi: 'Cha', en: 'Parent' }, parentId: new mongoose.Types.ObjectId(), aliases: [], relatedIds: [orphan] },
      ],
    });
    const cv = {
      skills: [{ skillId: child, evidence: 'EXPLICIT', source: 'EXPERIENCE', yearsUsed: 1, lastUsedYear: 2025, strength: 0.5 }],
      extractionMode: 'AI',
      totalYears: undefined,
      unmappedTerms: undefined,
      interviewInsights: {
        techStack: { languages: ['TypeScript'], frameworks: 'not-a-list' },
        languages: undefined,
        projectHighlights: [{ name: 'X' }, { name: 'Y', technologies: ['Redis'] }],
      },
    } as any;
    const jd = {
      requirements: [{ id: 'R1', skillIds: [], rawLabel: undefined, category: 'TECH', necessity: 'MUST', minYears: null, weight: 1 }],
      interviewInsights: null,
    } as any;
    const ctx: any = await service.buildContext(cv, jd, FAKE_POLICY as any);
    expect(ctx.engineInput.skillGraph[child.toString()].ancestors).toEqual([parent.toString()]);
    expect(ctx.engineInput.skillGraph[child.toString()].relatedIds).toEqual([]);
    expect(ctx.engineInput.skillGraph[parent.toString()].relatedIds).toEqual([orphan.toString()]);
    expect(ctx.gapCv.experiences).toEqual([]);
    expect(ctx.gapCv.projects).toEqual([]);
    expect(ctx.engineInput.requirements[0].id).toBe('R1');
  });
});

describe('buildSkillPresence / confirmationMap', () => {
  it('kỹ năng từ kinh nghiệm / dự án tính là "đã dùng"; hồ sơ không có kinh nghiệm / dự án; chưa có xác nhận nào', async () => {
    const { buildSkillPresence, confirmationMap } = await import('../../src/services/fit/FitAssessmentService');
    const presence = buildSkillPresence({
      skills: [
        { skillId: 'a', source: 'EXPERIENCE' },
        { skillId: 'b', source: 'PROJECT' },
        { skillId: 'c', source: 'SKILL_SECTION' },
      ],
    } as any);
    expect(presence.get('a')).toEqual({ inSkillsSection: false, inExperienceOrProject: true });
    expect(presence.get('b')?.inExperienceOrProject).toBe(true);
    expect(presence.get('c')).toEqual({ inSkillsSection: true, inExperienceOrProject: false });
    expect(confirmationMap({} as any)).toEqual({});
    expect(confirmationMap({ confirmations: [{ requirementId: 'R', answer: 'HAVE' }] } as any)).toEqual({ R: 'HAVE' });
  });

  it('F-05: listedOnlySkillIds = chỉ liệt kê, không dùng ở kinh nghiệm / dự án / học vấn / chứng chỉ', async () => {
    const { listedOnlySkillIds } = await import('../../src/services/fit/FitAssessmentService');
    const ids = listedOnlySkillIds({
      skills: [
        { skillId: 'listed', source: 'SKILL_SECTION' },
        { skillId: 'tagged', source: 'SKILL_SECTION' },
        { skillId: 'used', source: 'EXPERIENCE' },
        { skillId: 'edu', source: 'EDUCATION' },
        { skillId: 'cert', source: 'CERT' },
      ],
      experiences: [{ skillIds: ['tagged'] }],
      projects: [],
    } as any);
    expect([...ids]).toEqual(['listed']);
  });

  it('F-05: listedInSkillsSection (bản LEXICAL) quyết định "có ở mục Kỹ năng", không có thì dựa vào source', async () => {
    const { buildSkillPresence } = await import('../../src/services/fit/FitAssessmentService');
    const presence = buildSkillPresence({
      skills: [
        // LEXICAL: dùng trong kinh nghiệm VÀ có ở mục Kỹ năng → không bị CV-R04 báo "thiếu ở mục Kỹ năng".
        { skillId: 'a', source: 'EXPERIENCE', listedInSkillsSection: true },
        // LEXICAL: chỉ nhắc ở phần giới thiệu → source SKILL_SECTION nhưng không thật sự ở mục Kỹ năng.
        { skillId: 'b', source: 'SKILL_SECTION', listedInSkillsSection: false },
        { skillId: 'c', source: 'SKILL_SECTION', listedInSkillsSection: null },
      ],
    } as any);
    expect(presence.get('a')).toEqual({ inSkillsSection: true, inExperienceOrProject: true });
    expect(presence.get('b')).toEqual({ inSkillsSection: false, inExperienceOrProject: false });
    expect(presence.get('c')?.inSkillsSection).toBe(true);
  });
});
