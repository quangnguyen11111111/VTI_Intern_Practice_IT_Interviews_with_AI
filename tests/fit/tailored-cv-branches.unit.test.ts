// Tác dụng: Kiểm thử các nhánh còn thiếu của TailoredCvService (Phase 3, nâng coverage services/fit/**): dựng bản
//   nháp khi thiếu / có insights, đổi tên kỹ năng theo JD, chọn vị trí chèn bullet, gợi ý AI, làm sạch bản nháp,
//   và get / save / list qua repository giả (kiểm quyền sở hữu, dùng bản đã lưu).
import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import {
  buildInitialDraft,
  buildInserts,
  confirmedDraft,
  InitialDraftInput,
  projectTailoredScore,
  sanitizeDraft,
  TailoredCvDraft,
  TailoredCvService,
  TAILORED_CV_LIMITS,
} from '../../src/services/fit/TailoredCvService';
import { FitEngineInput, FitPolicyInput } from '../../src/services/fit/FitEngine';

const NAMES: Record<string, string> = { react: 'React', reactjs: 'ReactJS', docker: 'Docker', node: 'Node.js', sql: 'SQL' };
const skillName = (id: string) => NAMES[id] ?? null;

const emptyDraft = (): TailoredCvDraft => ({
  headline: '',
  summary: '',
  skills: [],
  achievements: [],
  experiences: [],
  projects: [],
  educations: [],
  certifications: [],
  languages: [],
});

const action = (over: Record<string, unknown>) =>
  ({
    requirementId: 'REQ-01',
    type: 'SURFACE',
    necessity: 'MUST',
    reasonCode: 'X',
    targetSkillId: 'docker',
    matchedSkillId: null,
    locations: [],
    estimatedGain: 5,
    projectedScore: 0,
    projectedBand: 'MODERATE',
    confirmation: null,
    ...over,
  }) as any;

describe('buildInitialDraft', () => {
  const baseInput = (over: Partial<InitialDraftInput> = {}): InitialDraftInput => ({
    cv: {
      skills: [{ skillId: 'node' }, { skillId: 'unknown' }] as any,
      experiences: [
        { title: 'Backend Dev', company: '[REDACTED]', fromYear: 2021, toYear: null, skillIds: ['node', 'missing'] },
        { title: 'Intern', company: 'ACME', fromYear: 2020, toYear: 2020, skillIds: [] },
        { title: 'Freelance', company: 'Self', fromYear: null, toYear: 2019, skillIds: [] },
        { title: 'Old', company: 'X', fromYear: null, toYear: null, skillIds: [] },
        { title: 'Range', company: 'Y', fromYear: 2015, toYear: 2018, skillIds: [] },
      ] as any,
      projects: [{ title: 'Shop', summary: 'Trang bán hàng', skillIds: ['react'], role: null }] as any,
      educations: [{ degree: 'Kỹ sư', field: 'CNTT', graduationYear: 2021 }, { degree: null, field: null, graduationYear: null }] as any,
      certifications: [{ name: 'AWS', year: 2023 }, { name: 'Scrum', year: null }] as any,
      totalYears: 4,
      interviewInsights: null,
    },
    jd: { requirements: [
      { id: 'REQ-N', necessity: 'NICE' },
      { id: 'REQ-M', necessity: 'MUST' },
      { id: 'REQ-P', necessity: 'PLUS' },
    ] } as any,
    gapActions: [],
    breakdown: [
      { requirementId: 'REQ-N', matchedSkillId: 'node', status: 'MATCH' },
      { requirementId: 'REQ-M', matchedSkillId: 'reactjs', status: 'PARTIAL' },
      { requirementId: 'REQ-P', matchedSkillId: 'nameless', status: 'MATCH' },
    ],
    skillName,
    ...over,
  });

  it('không có insights: headline lấy từ kinh nghiệm đầu, kỹ năng khớp JD đứng trước (MUST trước NICE), bỏ mặt nạ [REDACTED]', () => {
    const draft = buildInitialDraft(baseInput());
    expect(draft.headline).toBe('Backend Dev');
    expect(draft.skills.slice(0, 2)).toEqual(['ReactJS', 'Node.js']);
    expect(draft.summary).toBe('Backend Dev với 4 năm kinh nghiệm. Thế mạnh: ReactJS, Node.js.');
    expect(draft.experiences[0].subtitle).toBe('');
    expect(draft.experiences.map((e) => e.period)).toEqual(['2021 – nay', '2020', '2019', '', '2015 – 2018']);
    expect(draft.experiences[0].technologies).toEqual(['Node.js']);
    expect(draft.educations).toEqual(['Kỹ sư – CNTT (2021)']);
    expect(draft.certifications).toEqual(['AWS (2023)', 'Scrum']);
    expect(draft.languages).toEqual([]);
    expect(draft.achievements).toEqual([]);
  });

  it('gap RENAME: hiện tên theo JD kèm tên trong CV', () => {
    const draft = buildInitialDraft(
      baseInput({ gapActions: [{ requirementId: 'REQ-M', type: 'RENAME', targetSkillId: 'react', matchedSkillId: 'reactjs' }] as any })
    );
    expect(draft.skills[0]).toBe('React (ReactJS)');
    expect(draft.summary).toContain('Thế mạnh: React, Node.js.');
  });

  it('gap RENAME: không liệt kê trùng (tên CV đã ở trong ngoặc; CV đã ghi sẵn tên JD thì không thêm ngoặc)', () => {
    const gapActions = [{ requirementId: 'REQ-M', type: 'RENAME', targetSkillId: 'react', matchedSkillId: 'reactjs' }] as any;
    const input = baseInput({ gapActions });
    expect(buildInitialDraft(input).skills).not.toContain('ReactJS');
    input.cv = { ...input.cv, skills: [...input.cv.skills, { skillId: 'react' }, { skillId: 'reactjs' }] as any };
    const draft = buildInitialDraft(input);
    expect(draft.skills.filter((s) => s.startsWith('React'))).toEqual(['React', 'ReactJS']);
    expect(draft.summary).toContain('Thế mạnh: React, Node.js.');
  });

  it('có insights: dùng chức danh, lĩnh vực, thành tựu, ngôn ngữ, và ghép điểm nổi bật dự án', () => {
    const input = baseInput();
    input.cv.interviewInsights = {
      currentTitle: 'Senior Backend',
      businessDomains: ['fintech', 'ecommerce', 'edtech', 'health'],
      keyAchievements: ['Giảm 40% độ trễ'],
      languages: [{ language: 'Tiếng Anh', level: 'IELTS 7.0' }, { language: 'Tiếng Nhật', level: null }],
      projectHighlights: [{ name: 'Shop', role: 'Lead', technologies: ['Redis'], responsibilities: 'Thiết kế API', challenges: '' }],
    } as any;
    const draft = buildInitialDraft(input);
    expect(draft.headline).toBe('Senior Backend');
    expect(draft.summary).toContain('Lĩnh vực: fintech, ecommerce, edtech.');
    expect(draft.achievements).toEqual(['Giảm 40% độ trễ']);
    expect(draft.languages).toEqual(['Tiếng Anh – IELTS 7.0', 'Tiếng Nhật']);
    expect(draft.projects[0]).toMatchObject({ subtitle: 'Lead', technologies: ['Redis', 'React'], bullets: ['Trang bán hàng', 'Thiết kế API'] });
  });

  it('không có chức danh nhưng có số năm; không có cả hai thì bỏ câu mở đầu', () => {
    const noTitle = baseInput();
    noTitle.cv.experiences = [];
    noTitle.breakdown = [];
    expect(buildInitialDraft(noTitle).summary).toBe('4 năm kinh nghiệm.');
    noTitle.cv.totalYears = null;
    const draft = buildInitialDraft(noTitle);
    expect(draft.summary).toBe('');
    expect(draft.headline).toBe('');
  });
});

describe('buildInserts', () => {
  const draft = (): TailoredCvDraft => ({
    ...emptyDraft(),
    experiences: [{ title: 'Dev', subtitle: '', period: '', technologies: [], bullets: [] }],
    projects: [{ title: 'Shop', subtitle: '', period: '', technologies: [], bullets: [] }],
  });
  const base = { rewriteSuggestions: [], requirementLabel: (id: string) => `Nhãn ${id}`, skillName };

  it('bỏ LEARN, bỏ trùng (cùng yêu cầu + loại), CONFIRM không có câu chèn', () => {
    const inserts = buildInserts({
      ...base,
      draft: draft(),
      gapActions: [
        action({ type: 'LEARN' }),
        action({ type: 'SURFACE' }),
        action({ type: 'SURFACE' }),
        action({ requirementId: 'REQ-02', type: 'CONFIRM' }),
      ],
    });
    expect(inserts.map((i) => `${i.requirementId}:${i.actionType}`)).toEqual(['REQ-01:SURFACE', 'REQ-02:CONFIRM']);
    expect(inserts[0].text).toContain('Docker');
    expect(inserts[0].placeholders.length).toBeGreaterThan(0);
    expect(inserts[1].text).toBe('');
    expect(inserts[1].placeholders).toEqual([]);
  });

  it('chọn vị trí: đúng dự án được chỉ ra; vị trí không tồn tại → kinh nghiệm đầu; không có kinh nghiệm → dự án đầu; trống → null', () => {
    const at = (locations: unknown[], d = draft()) =>
      buildInserts({ ...base, draft: d, gapActions: [action({ locations })] })[0].target;
    expect(at([{ kind: 'SKILL_SECTION', index: 0, title: '' }, { kind: 'PROJECT', index: 0, title: 'Shop' }])).toEqual({ kind: 'PROJECT', index: 0 });
    expect(at([{ kind: 'EXPERIENCE', index: 5, title: '' }])).toEqual({ kind: 'EXPERIENCE', index: 0 });
    expect(at([], { ...draft(), experiences: [] })).toEqual({ kind: 'PROJECT', index: 0 });
    expect(at([], emptyDraft())).toBeNull();
  });

  it('ưu tiên gợi ý AI đã lưu; RENAME / QUANTIFY / yêu cầu không gắn kỹ năng dùng câu mẫu', () => {
    const [ai] = buildInserts({
      ...base,
      draft: draft(),
      rewriteSuggestions: [
        { requirementId: 'REQ-01', actionType: 'SURFACE', mode: 'AI', items: [{ original: '', suggested: 'Dùng Docker đóng gói 5 service', rationale: '', placeholders: [] }], rejectedCount: 0, createdAt: new Date() },
      ] as any,
      gapActions: [action({})],
    });
    expect(ai.text).toBe('Dùng Docker đóng gói 5 service');
    const [rename, quantify, noSkill] = buildInserts({
      ...base,
      draft: draft(),
      gapActions: [
        action({ requirementId: 'R1', type: 'RENAME', targetSkillId: 'react', matchedSkillId: 'reactjs' }),
        action({ requirementId: 'R2', type: 'QUANTIFY', targetSkillId: null }),
        action({ requirementId: 'R3', type: 'SURFACE', targetSkillId: null }),
      ],
    });
    expect(rename.text).toContain('React (ReactJS)');
    expect(quantify.skillName).toBeNull();
    expect(quantify.text).toContain('[kết quả đo được');
    expect(noSkill.text).toContain('Nhãn R3');
    expect([rename.estimatedGain > 0, noSkill.estimatedGain]).toEqual([true, 0]); // không gắn kỹ năng: server không cộng điểm
  });
});

describe('sanitizeDraft', () => {
  it('cắt độ dài, giới hạn số mục, che email / số điện thoại, bỏ mục rỗng', () => {
    const long = 'x'.repeat(500);
    const clean = sanitizeDraft({
      ...emptyDraft(),
      headline: `  ${long}  `,
      summary: 'Liên hệ a.b@example.com hoặc 0912345678',
      skills: [...Array.from({ length: 80 }, (_, i) => `S${i}`), '   '],
      experiences: Array.from({ length: 20 }, () => ({ title: 't', subtitle: 's', period: `  ${'p'.repeat(100)}`, technologies: [], bullets: ['b'] })),
    });
    expect(clean.headline).toHaveLength(200);
    expect(clean.summary).not.toContain('a.b@example.com');
    expect(clean.summary).not.toContain('0912345678');
    expect(clean.skills).toHaveLength(TAILORED_CV_LIMITS.listItems);
    expect(clean.experiences).toHaveLength(TAILORED_CV_LIMITS.entries);
    expect(clean.experiences[0].period).toHaveLength(60);
  });
});

describe('confirmedDraft (MATCH-6)', () => {
  const entry = (bullets: string[]) => ({ title: 'Dev', subtitle: '', period: '', technologies: [], bullets });

  it('bỏ câu đề xuất chưa Giữ, trả câu gốc về đúng chỗ; không có câu chờ thì bản nháp giữ nguyên', () => {
    const draft: TailoredCvDraft = {
      ...emptyDraft(),
      experiences: [entry(['Câu gốc 1', 'Viết lại bằng Docker', 'Câu mới có Docker', 'Câu mới có Docker'])],
      projects: [entry(['Câu dự án'])],
      pending: [
        { requirementId: 'REQ-01', actionType: 'RENAME', text: 'Viết lại bằng Docker', replaces: 'Câu gốc 2' },
        { requirementId: 'REQ-02', actionType: 'SURFACE', text: ' Câu mới có Docker' },
      ],
    };
    const result = confirmedDraft(draft);
    // Câu trùng chữ: mỗi đề xuất chỉ ứng với một dòng.
    expect(result.experiences[0].bullets).toEqual(['Câu gốc 1', 'Câu gốc 2', 'Câu mới có Docker']);
    expect(result.projects).toEqual(draft.projects);
    expect(result).not.toHaveProperty('pending');
    const plain = { ...emptyDraft(), experiences: [entry(['a'])] };
    expect(confirmedDraft(plain)).toEqual(plain);
  });

  it('sanitizeDraft cắt / che câu chờ duyệt giống hệt gạch đầu dòng và bỏ câu không còn trong CV', () => {
    const text = `Dùng Docker, liên hệ a.b@example.com ${'x'.repeat(400)}`;
    const clean = sanitizeDraft({
      ...emptyDraft(),
      experiences: [entry([text])],
      pending: [
        { requirementId: 'REQ-01', actionType: 'SURFACE', text },
        { requirementId: 'REQ-02', actionType: 'SURFACE', text: 'Câu đã xoá' },
      ],
    });
    expect(clean.pending).toEqual([{ requirementId: 'REQ-01', actionType: 'SURFACE', text: clean.experiences[0].bullets[0].trim() }]);
    expect(confirmedDraft(clean).experiences[0].bullets).toEqual([]);
  });
});

describe('projectTailoredScore', () => {
  const POLICY: FitPolicyInput = {
    groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
    matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
    recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
    evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
    seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
    bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
    blockerWeightThreshold: 0.8,
  };
  const engineInput: FitEngineInput = {
    cvSkills: [],
    requirements: [{ id: 'REQ-01', skillIds: ['docker'], necessity: 'MUST', minYears: null, weight: 1 }],
    skillGraph: {},
    policy: POLICY,
    seniorityDelta: null,
    domainMatch: null,
    asOfYear: 2026,
  };
  const withBullet = (bullet: string): TailoredCvDraft => ({
    ...emptyDraft(),
    experiences: [{ title: 'Dev', subtitle: '', period: '', technologies: [], bullets: [bullet] }],
  });

  it('bullet còn [chỗ trống], gap CONFIRM, hoặc gap không có kỹ năng đích thì không được tính', () => {
    const input = (bullet: string, gapActions: any[]) => ({
      engineInput,
      gapActions,
      skillTerms: (id: string) => (id === 'docker' ? ['Docker'] : []),
      draft: withBullet(bullet),
      initial: emptyDraft(),
    });
    expect(projectTailoredScore(input('Dùng Docker để [mô tả]', [action({})])).appliedRequirementIds).toEqual([]);
    expect(projectTailoredScore(input('Dùng Docker đóng gói service', [action({ type: 'CONFIRM' })])).appliedRequirementIds).toEqual([]);
    expect(projectTailoredScore(input('Dùng Docker đóng gói service', [action({ targetSkillId: null })])).appliedRequirementIds).toEqual([]);
    const fixed = projectTailoredScore(input('Dùng Docker đóng gói service', [action({}), action({ type: 'RENAME' })]));
    expect(fixed.appliedRequirementIds).toEqual(['REQ-01']);
    expect(fixed.score).toBeGreaterThan(fixed.baseScore);
  });
});

describe('TailoredCvService get / save / list', () => {
  const assessmentDoc = (over: Record<string, unknown> = {}) => ({
    _id: 'fa-1',
    userId: 'u1',
    candidateProfileId: 'cv-1',
    jobProfileId: 'jd-1',
    score: 60,
    breakdown: [],
    gapActions: [],
    rewriteSuggestions: [],
    tailoredCv: null,
    ...over,
  });
  const nodeMap = new Map([['docker', { name: { vi: 'Docker', en: 'Docker' }, aliases: ['docker'] }]]);
  const fitAssessmentService = {
    loadInputs: vi.fn(async () => ({
      cv: { skills: [], experiences: [], projects: [], educations: [], certifications: [], totalYears: null, interviewInsights: null },
      jd: { requirements: [{ id: 'REQ-01', necessity: 'MUST', rawLabel: 'Docker' }], interviewInsights: { jobTitle: 'DevOps' }, label: 'JD' },
      policy: {},
    })),
    buildContext: vi.fn(async () => ({
      idToNode: nodeMap,
      engineInput: {
        cvSkills: [], requirements: [{ id: 'REQ-01', skillIds: ['docker'], necessity: 'MUST', minYears: null, weight: 1 }],
        skillGraph: {}, policy: {
          groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 }, matchStrength: { EXACT: 1, HIERARCHY: 0.7, RELATED: 0.45 },
          recencyFactor: { withinYears1: 1, withinYears3: 0.9, older: 0.75, unknown: 0.85 }, evidenceFactor: { EXPLICIT: 1, INFERRED: 0.8 },
          seniorityFactor: { atOrAbove: 1, below1: 0.9, below2OrMore: 0.75 }, bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 }, blockerWeightThreshold: 0.8,
        }, seniorityDelta: null, domainMatch: null, asOfYear: 2026,
      },
    })),
  };

  const build = (assessment: any, jds: any[] = []) => {
    const repo = {
      findOne: vi.fn(async (filter: any) => (filter.userId === assessment.userId ? assessment : null)),
      update: vi.fn(async () => assessment),
      find: vi.fn(async () => [assessment]),
    };
    const jdRepo = { find: vi.fn(async () => jds) };
    return { service: new TailoredCvService(fitAssessmentService as any, repo as any, jdRepo as any), repo, jdRepo };
  };

  it('người khác không xem được (404)', async () => {
    const { service } = build(assessmentDoc());
    await expect(service.get('someone-else', 'fa-1')).rejects.toMatchObject({ code: 'FIT_ASSESSMENT_NOT_FOUND' });
  });

  it('chưa lưu → trả bản nháp dựng sẵn, isSaved false, tên công việc từ insights JD', async () => {
    const { service } = build(assessmentDoc({ gapActions: [action({})] }));
    const view = await service.get('u1', 'fa-1');
    expect(view.isSaved).toBe(false);
    expect(view.jobTitle).toBe('DevOps');
    expect(view.inserts[0].requirementLabel).toBe('Docker');
    expect(view.projection.appliedRequirementIds).toEqual([]);
  });

  it('đã lưu → dùng bản đã lưu; save làm sạch rồi ghi', async () => {
    const savedAt = new Date('2026-11-20T00:00:00Z');
    const saved = { ...emptyDraft(), headline: 'Đã lưu', updatedAt: savedAt };
    const { service, repo } = build(assessmentDoc({ tailoredCv: saved }));
    const view = await service.get('u1', 'fa-1');
    expect(view.draft.headline).toBe('Đã lưu');
    expect(view.isSaved).toBe(true);

    const after = await service.save('u1', 'fa-1', { ...emptyDraft(), headline: '  Mới  ', summary: 'mail x@y.com' });
    expect(repo.update).toHaveBeenCalledTimes(1);
    expect(after.draft.headline).toBe('Mới');
    expect(after.draft.summary).not.toContain('x@y.com');
    expect(after.isSaved).toBe(true);
  });

  it('điểm chỉ tăng sau khi Giữ: câu còn chờ duyệt không được tính (MATCH-6)', async () => {
    const { service } = build(assessmentDoc({ gapActions: [action({})] }));
    const text = 'Đóng gói dịch vụ bằng Docker';
    const draft = { ...emptyDraft(), experiences: [{ title: 'Dev', subtitle: '', period: '', technologies: [], bullets: [text] }] };
    const waiting = await service.save('u1', 'fa-1', { ...draft, pending: [{ requirementId: 'REQ-01', actionType: 'SURFACE', text }] });
    expect(waiting.projection).toMatchObject({ score: waiting.projection.baseScore, appliedRequirementIds: [] });
    expect(waiting.draft.experiences[0].bullets).toEqual([text]); // câu vẫn nằm trong CV
    expect(waiting.draft.pending).toHaveLength(1);
    const kept = await service.save('u1', 'fa-1', { ...draft, pending: [] });
    expect(kept.projection.appliedRequirementIds).toEqual(['REQ-01']);
    expect(kept.projection.score).toBeGreaterThan(kept.projection.baseScore);
  });

  it('list: tên công việc lấy từ JD (insights → nhãn → "JD"); không có JD thì không truy vấn', async () => {
    const savedAt = new Date();
    const doc = assessmentDoc({ tailoredCv: { ...emptyDraft(), updatedAt: savedAt } });
    const withJd = build(doc, [{ _id: 'jd-1', label: 'Nhãn JD', interviewInsights: null }]);
    expect(await withJd.service.list('u1')).toEqual([{ assessmentId: 'fa-1', jobTitle: 'Nhãn JD', score: 60, updatedAt: savedAt }]);
    const noJd = build(doc, []);
    expect((await noJd.service.list('u1'))[0].jobTitle).toBe('JD');

    const empty = build(doc);
    empty.repo.find.mockResolvedValueOnce([]);
    expect(await empty.service.list('u1')).toEqual([]);
    expect(empty.jdRepo.find).not.toHaveBeenCalled();
  });
});
