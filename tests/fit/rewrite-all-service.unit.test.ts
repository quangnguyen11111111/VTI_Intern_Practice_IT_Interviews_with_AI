// Tác dụng: Kiểm thử "Gợi ý sửa tất cả" (MATCH-2 bước 4): RewriteAllService (một lần gọi AI, RewriteGuard từng câu,
//   câu viết lại đúng câu gốc, lỗi AI → 503, không còn gì → 409), prompt batch và buildInserts dùng `replaces`.
import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { RewriteAllService } from '../../src/services/fit/RewriteAllService';
import { buildInserts, TailoredCvDraft, TailoredCvInsert } from '../../src/services/fit/TailoredCvService';
import {
  cvRewriteBatchPrompt,
  MAX_BATCH_ITEMS,
  validateCvRewriteBatch,
} from '../../src/services/ai/cv-rewrite-batch-prompt';

const NODES = new Map([
  ['docker', { name: { vi: 'Docker', en: 'Docker' } }],
  ['java', { name: { vi: 'Java', en: 'Java' } }],
  ['spring', { name: { vi: 'Spring Boot', en: 'Spring Boot' } }],
  ['k8s', { name: { vi: 'Kubernetes', en: 'Kubernetes' } }],
]);

const BULLETS = [
  'Phát triển microservice cho ví điện tử bằng Java 17, Spring Boot.',
  'Tối ưu API thanh toán, giảm độ trễ p95 từ 800ms xuống 250ms.',
];

const draft: TailoredCvDraft = {
  headline: 'Backend Developer',
  summary: '',
  skills: [],
  achievements: [],
  experiences: [{ title: 'Backend Developer', subtitle: '', period: '2022 – nay', technologies: ['Java'], bullets: [...BULLETS, 'Sử dụng Docker để [mô tả việc bạn đã làm]'] }],
  projects: [],
  educations: [],
  certifications: [],
  languages: [],
};

const insert = (requirementId: string, actionType: TailoredCvInsert['actionType'], estimatedGain: number): TailoredCvInsert => ({
  requirementId,
  requirementLabel: `Yêu cầu ${requirementId}`,
  actionType,
  necessity: 'MUST',
  skillName: null,
  text: 'câu mẫu',
  placeholders: [],
  target: { kind: 'EXPERIENCE', index: 0 },
  replaces: null,
  estimatedGain,
});

const GAPS = [
  { requirementId: 'REQ-01', type: 'SURFACE', targetSkillId: 'docker', matchedSkillId: null },
  { requirementId: 'REQ-02', type: 'QUANTIFY', targetSkillId: 'java', matchedSkillId: null },
  { requirementId: 'REQ-03', type: 'RENAME', targetSkillId: 'spring', matchedSkillId: 'java' },
];

function build(ai: unknown, inserts: TailoredCvInsert[] = [insert('REQ-01', 'SURFACE', 10), insert('REQ-02', 'QUANTIFY', 5), insert('REQ-03', 'RENAME', 3), insert('REQ-04', 'CONFIRM', 20)], pending?: TailoredCvDraft['pending']) {
  const assessment: any = { _id: 'fa-1', userId: 'u1', candidateProfileId: 'cv-1', jobProfileId: 'jd-1', gapActions: GAPS, rewriteSuggestions: [{ requirementId: 'REQ-09', actionType: 'SURFACE', mode: 'AI', items: [] }] };
  const repo = {
    findOne: vi.fn(async (f: any) => (f.userId === 'u1' && f._id === 'fa-1' ? assessment : null)),
    update: vi.fn(async (_id: string, patch: any) => Object.assign(assessment, patch)),
  };
  const view = { assessmentId: 'fa-1', jobTitle: 'BE', draft: { ...draft, pending }, isSaved: true, updatedAt: new Date(), inserts, projection: {} };
  const tailoredCvService = { get: vi.fn(async () => view) };
  const fitAssessmentService = {
    loadInputs: vi.fn(async () => ({ cv: { skills: [{ skillId: 'java' }] }, jd: {}, policy: {} })),
    buildContext: vi.fn(async () => ({ idToNode: NODES })),
  };
  const extractDocument = vi.fn(async () => {
    if (ai === 'throw') throw new Error('provider down');
    return { data: ai, audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } };
  });
  const skillNormalizer = {
    findAllExact: vi.fn(async (text: string) =>
      [...NODES.entries()].filter(([, n]) => text.toLowerCase().includes(n.name.vi.toLowerCase())).map(([id]) => id)
    ),
  };
  const service = new RewriteAllService(fitAssessmentService as any, tailoredCvService as any, repo as any, { extractDocument } as any, skillNormalizer as any);
  return { service, repo, assessment, extractDocument };
}

describe('RewriteAllService.suggestAll', () => {
  it('gọi AI MỘT lần cho mọi dòng sửa được (bỏ CONFIRM), lưu câu đạt kèm câu gốc được viết lại', async () => {
    const { service, assessment, extractDocument } = build({
      suggestions: [
        { id: 'r1', basedOn: null, suggested: 'Đóng gói dịch vụ bằng Docker để [mô tả việc bạn đã làm]', rationale: 'nêu Docker' },
        { id: 'r2', basedOn: 1, suggested: 'Tối ưu API thanh toán bằng Java, giảm độ trễ p95 từ 800ms xuống 250ms.', rationale: 'giữ số liệu' },
        { id: 'r3', basedOn: 0, suggested: 'Phát triển microservice cho ví điện tử bằng Java 17 và Spring Boot.', rationale: 'dùng tên JD' },
      ],
    });
    const result = await service.suggestAll('u1', 'fa-1');
    expect(extractDocument).toHaveBeenCalledTimes(1);
    const payload = JSON.parse((extractDocument.mock.calls[0] as any[])[2].split('\n')[1]);
    expect(payload.items.map((i: any) => i.id)).toEqual(['r1', 'r2', 'r3']);
    // Câu còn [...] trong bản nháp không gửi làm căn cứ.
    expect(payload.items[0].bullets).toEqual(BULLETS);
    expect(result.summary).toEqual({ requested: 3, ai: 3, template: 0, rejected: 0, aiKeys: ['REQ-01:SURFACE', 'REQ-02:QUANTIFY', 'REQ-03:RENAME'] });
    const byReq = new Map(assessment.rewriteSuggestions.map((s: any) => [s.requirementId, s]));
    expect((byReq.get('REQ-02') as any).items[0].replaces).toBe(BULLETS[1]);
    expect((byReq.get('REQ-01') as any).items[0].replaces).toBeNull();
    expect(byReq.has('REQ-09')).toBe(true); // gợi ý cũ của dòng khác giữ nguyên
  });

  it('RewriteGuard loại câu bịa số / viết lại trùng một câu gốc → dòng đó giữ câu mẫu', async () => {
    const { service, assessment } = build({
      suggestions: [
        { id: 'r1', basedOn: 0, suggested: 'Phát triển microservice bằng Java 17, Spring Boot cho 10000 người dùng.', rationale: '' },
        { id: 'r2', basedOn: 1, suggested: 'Tối ưu API thanh toán bằng Java, giảm p95 từ 800ms xuống 250ms ([X%]).', rationale: '' },
        { id: 'r3', basedOn: 1, suggested: 'Tối ưu API thanh toán Spring Boot, giảm p95 từ 800ms xuống 250ms.', rationale: '' },
      ],
    });
    const result = await service.suggestAll('u1', 'fa-1');
    expect(result.summary).toEqual({ requested: 3, ai: 1, template: 2, rejected: 2, aiKeys: ['REQ-02:QUANTIFY'] });
    expect(assessment.rewriteSuggestions.map((s: any) => s.requirementId)).toEqual(['REQ-09', 'REQ-02']);
  });

  it('câu đề xuất chưa Giữ không được dùng làm căn cứ (MATCH-6)', async () => {
    const pending = [{ requirementId: 'REQ-02', actionType: 'QUANTIFY', text: BULLETS[1], replaces: 'Tối ưu API thanh toán.' }];
    const { service, extractDocument } = build({ suggestions: [] }, undefined, pending);
    await service.suggestAll('u1', 'fa-1');
    const payload = JSON.parse((extractDocument.mock.calls[0] as any[])[2].split('\n')[1]);
    expect(payload.items[0].bullets).toEqual([BULLETS[0]]);
  });

  it('chỉ gửi các câu client yêu cầu (đúng cả loại hành động)', async () => {
    const { service, extractDocument } = build({ suggestions: [] });
    const result = await service.suggestAll('u1', 'fa-1', [
      { requirementId: 'REQ-03', actionType: 'RENAME' },
      { requirementId: 'REQ-01', actionType: 'QUANTIFY' },
    ]);
    const payload = JSON.parse((extractDocument.mock.calls[0] as any[])[2].split('\n')[1]);
    expect(payload.items).toHaveLength(1);
    expect(payload.items[0]).toMatchObject({ action: 'RENAME', targetSkill: 'Spring Boot', matchedSkill: 'Java' });
    expect(result.summary).toEqual({ requested: 1, ai: 0, template: 1, rejected: 0, aiKeys: [] });
  });

  it('AI lỗi hoặc sai khuôn → 503 AI_REWRITE_UNAVAILABLE, không ghi gì', async () => {
    for (const ai of ['throw', { nope: true }]) {
      const { service, repo } = build(ai);
      await expect(service.suggestAll('u1', 'fa-1')).rejects.toMatchObject({ statusCode: 503, code: 'AI_REWRITE_UNAVAILABLE' });
      expect(repo.update).not.toHaveBeenCalled();
    }
  });

  it('không còn dòng nào sửa được → 409 REWRITE_NOTHING_TO_DO, không gọi AI', async () => {
    const { service, extractDocument } = build({ suggestions: [] }, [insert('REQ-04', 'CONFIRM', 20)]);
    await expect(service.suggestAll('u1', 'fa-1')).rejects.toMatchObject({ statusCode: 409, code: 'REWRITE_NOTHING_TO_DO' });
    expect(extractDocument).not.toHaveBeenCalled();
  });

  it('đánh giá của người khác → 404', async () => {
    const { service } = build({ suggestions: [] });
    await expect(service.suggestAll('u2', 'fa-1')).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('cv-rewrite-batch-prompt', () => {
  const item = { id: 'r1', action: 'SURFACE' as const, requirement: 'Docker', targetSkill: 'Docker', matchedSkill: null, sectionTitle: null, bullets: [], allowedSkills: [] };

  it(`từ chối 0 hoặc hơn ${MAX_BATCH_ITEMS} mục`, () => {
    expect(() => cvRewriteBatchPrompt([])).toThrow();
    expect(() => cvRewriteBatchPrompt(Array.from({ length: MAX_BATCH_ITEMS + 1 }, () => item))).toThrow();
  });

  it('bỏ riêng mục sai khuôn, basedOn không hợp lệ → null, khoá lạ ở gốc → lỗi', () => {
    const data = validateCvRewriteBatch({
      suggestions: [{ id: 'r1', basedOn: 99, suggested: 'Dùng Docker' }, { id: 'r2' }, { id: 'r3', basedOn: '1', suggested: 'x', score: 5 }],
    });
    expect(data.suggestions.map((s) => [s.id, s.basedOn])).toEqual([['r1', null], ['r3', null]]);
    expect(() => validateCvRewriteBatch({ suggestions: [], score: 100 })).toThrow();
  });
});

describe('buildInserts dùng câu viết lại (replaces)', () => {
  const run = (replaces: string) =>
    buildInserts({
      gapActions: [{ requirementId: 'REQ-02', type: 'QUANTIFY', necessity: 'MUST', targetSkillId: 'java', matchedSkillId: null, locations: [{ kind: 'EXPERIENCE', index: 0, title: '' }], estimatedGain: 5 }] as any,
      rewriteSuggestions: [{ requirementId: 'REQ-02', actionType: 'QUANTIFY', mode: 'AI', rejectedCount: 0, createdAt: new Date(), items: [{ original: replaces, suggested: 'Câu mới', rationale: '', placeholders: [], replaces }] }],
      requirementLabel: (id) => id,
      skillName: (id) => NODES.get(id)?.name.vi ?? null,
      draft,
    })[0];

  it('câu gốc còn trong mục đích → Áp dụng sẽ thay câu đó', () => {
    expect(run(BULLETS[1])).toMatchObject({ text: 'Câu mới', replaces: BULLETS[1] });
  });

  it('câu gốc đã bị sửa / xoá → thêm câu mới', () => {
    expect(run('Câu không còn trong CV').replaces).toBeNull();
  });
});
