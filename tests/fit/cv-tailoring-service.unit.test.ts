// Tác dụng: Kiểm thử CvTailoringService (Phase 3, nâng coverage services/fit/**): xác nhận CONFIRM, gợi ý viết lại
//   bằng AI (lọc câu bịa số / bịa kỹ năng, rơi về câu mẫu), chọn đoạn CV gốc theo vị trí gap, so sánh trước / sau.
import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';

const compareAssessments = vi.hoisted(() => vi.fn(() => ({ sentinel: 'comparison' })));
vi.mock('../../src/services/fit/FitComparison', () => ({ compareAssessments }));

import { CvTailoringService } from '../../src/services/fit/CvTailoringService';

const POLICY = {
  groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 }, matchStrength: { EXACT: 1, HIERARCHY: 0.7, RELATED: 0.45 },
  recencyFactor: { withinYears1: 1, withinYears3: 0.9, older: 0.75, unknown: 0.85 }, evidenceFactor: { EXPLICIT: 1, INFERRED: 0.8 },
  seniorityFactor: { atOrAbove: 1, below1: 0.9, below2OrMore: 0.75 }, bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 }, blockerWeightThreshold: 0.8,
};

const NODES = new Map([
  ['docker', { name: { vi: 'Docker', en: 'Docker' } }],
  ['node', { name: { vi: 'Node.js', en: 'Node.js' } }],
  ['k8s', { name: { vi: 'Kubernetes', en: 'Kubernetes' } }],
]);

const cv = {
  skills: [{ skillId: 'node' }],
  experiences: [{ title: 'Backend Developer tại ACME' }],
  projects: [{ title: 'Ví điện tử', summary: 'Xây dựng API thanh toán' }],
  interviewInsights: { projectHighlights: [{ name: 'Ví điện tử', responsibilities: 'Thiết kế API', challenges: 'Xử lý trùng giao dịch' }] },
};

const gap = (over: Record<string, unknown> = {}) => ({
  requirementId: 'REQ-01', type: 'SURFACE', necessity: 'MUST', targetSkillId: 'docker', matchedSkillId: null,
  locations: [{ kind: 'EXPERIENCE', index: 0, title: 'Backend' }], estimatedGain: 5, ...over,
});

function build(options: {
  assessment?: Record<string, unknown>;
  ai?: { suggestions: Array<{ suggested: string; rationale: string }> } | 'none' | 'throw';
} = {}) {
  const assessment: any = {
    _id: 'fa-1', userId: 'u1', candidateProfileId: 'cv-1', jobProfileId: 'jd-1',
    breakdown: [{ requirementId: 'REQ-01' }], confirmations: [], gapActions: [gap()], rewriteSuggestions: [],
    previousAssessmentId: null, ...options.assessment,
  };
  const repo = {
    findOne: vi.fn(async (filter: any) => {
      if (filter.userId !== 'u1') return null;
      if (String(filter._id) === 'fa-1') return assessment;
      if (String(filter._id) === 'fa-prev') return { _id: 'fa-prev' };
      return null;
    }),
    findOwned: vi.fn(async () => assessment),
    update: vi.fn(async (_id: string, patch: any) => Object.assign(assessment, patch)),
  };
  const jdRepo = { findOne: vi.fn(async () => ({ requirements: [{ id: 'REQ-01', rawLabel: 'Có kinh nghiệm Docker' }] })) };
  const fitAssessmentService = {
    loadInputs: vi.fn(async () => ({ cv, jd: { requirements: [{ id: 'REQ-01', rawLabel: 'Có kinh nghiệm Docker' }] }, policy: POLICY })),
    buildContext: vi.fn(async () => ({
      cv, jd: { requirements: [{ id: 'REQ-01', rawLabel: 'Có kinh nghiệm Docker' }] }, idToNode: NODES,
      engineInput: { cvSkills: [], requirements: [{ id: 'REQ-01', skillIds: ['docker'], necessity: 'MUST', minYears: null, weight: 1 }],
        skillGraph: {}, policy: POLICY, seniorityDelta: null, domainMatch: null, asOfYear: 2026 },
    })),
    gapActionsFor: vi.fn(() => [gap({ type: 'SURFACE' })]),
  };
  const extractDocument = vi.fn(async () => {
    if (options.ai === 'throw') throw new Error('provider down');
    return { data: options.ai && options.ai !== 'none' ? options.ai : { suggestions: [] }, audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } };
  });
  const aiProvider: any = options.ai === 'none' ? {} : { extractDocument };
  // Gia lap SkillNormalizer.findAllExact: tim ten ky nang trong cau.
  const skillNormalizer = {
    findAllExact: vi.fn(async (text: string) =>
      [...NODES.entries()].filter(([, n]) => text.toLowerCase().includes(n.name.vi.toLowerCase())).map(([id]) => id)
    ),
  };
  const service = new CvTailoringService(fitAssessmentService as any, repo as any, jdRepo as any, aiProvider, skillNormalizer as any);
  return { service, repo, assessment, extractDocument, fitAssessmentService };
}

describe('CvTailoringService.suggestRewrite', () => {
  it('đánh giá của người khác → 404', async () => {
    const { service } = build();
    await expect(service.suggestRewrite('u2', 'fa-1', { requirementId: 'REQ-01' })).rejects.toMatchObject({ code: 'FIT_ASSESSMENT_NOT_FOUND' });
  });

  it('chỉ có gap CONFIRM → 409 cần xác nhận trước; không có gap viết lại được → 404', async () => {
    const confirmOnly = build({ assessment: { gapActions: [gap({ type: 'CONFIRM' })] } });
    await expect(confirmOnly.service.suggestRewrite('u1', 'fa-1', { requirementId: 'REQ-01' })).rejects.toMatchObject({ code: 'REWRITE_NEEDS_CONFIRMATION' });
    const none = build({ assessment: { gapActions: [gap({ type: 'LEARN' })] } });
    await expect(none.service.suggestRewrite('u1', 'fa-1', { requirementId: 'REQ-01' })).rejects.toMatchObject({ code: 'REWRITE_NOT_APPLICABLE' });
    const wrongType = build();
    await expect(wrongType.service.suggestRewrite('u1', 'fa-1', { requirementId: 'REQ-01', actionType: 'QUANTIFY' })).rejects.toMatchObject({ code: 'REWRITE_NOT_APPLICABLE' });
  });

  it('giữ gợi ý AI hợp lệ, loại câu bịa số liệu / bịa kỹ năng / không đổi gì; ghi đè gợi ý cũ cùng yêu cầu + loại', async () => {
    const { service, repo } = build({
      assessment: { rewriteSuggestions: [{ requirementId: 'REQ-01', actionType: 'SURFACE', items: [], mode: 'TEMPLATE' }, { requirementId: 'REQ-09', actionType: 'SURFACE', items: [] }] },
      ai: { suggestions: [
        { suggested: 'Đóng gói dịch vụ Node.js bằng Docker cho môi trường thử nghiệm', rationale: 'Nêu rõ Docker' },
        { suggested: 'Dùng Docker giảm 70% thời gian deploy', rationale: 'bịa số' },
        { suggested: 'Triển khai Docker trên Kubernetes', rationale: 'bịa kỹ năng' },
      ] },
    });
    const entry = await service.suggestRewrite('u1', 'fa-1', { requirementId: 'REQ-01' });
    expect(entry.mode).toBe('AI');
    expect(entry.items.map((i) => i.suggested)).toEqual(['Đóng gói dịch vụ Node.js bằng Docker cho môi trường thử nghiệm']);
    expect(entry.rejectedCount).toBe(2);
    expect(entry.items[0].original).toBe('Backend Developer tại ACME');
    const saved = repo.update.mock.calls[0][1].rewriteSuggestions;
    expect(saved.map((s: any) => s.requirementId)).toEqual(['REQ-09', 'REQ-01']);
  });

  it('gợi ý AI giống hệt câu gốc bị loại (UNCHANGED) → câu mẫu', async () => {
    const { service } = build({ ai: { suggestions: [{ suggested: 'Backend  Developer tại ACME', rationale: 'không đổi' }] } });
    const entry = await service.suggestRewrite('u1', 'fa-1', { requirementId: 'REQ-01' });
    expect(entry.rejectedCount).toBe(1);
    expect(entry.mode).toBe('TEMPLATE');
  });

  it('provider không có extractDocument hoặc AI lỗi → câu mẫu (TEMPLATE)', async () => {
    for (const ai of ['none', 'throw'] as const) {
      const { service } = build({ ai });
      const entry = await service.suggestRewrite('u1', 'fa-1', { requirementId: 'REQ-01' });
      expect(entry.mode).toBe('TEMPLATE');
      expect(entry.items).toHaveLength(1);
      expect(entry.items[0].suggested).toContain('Docker');
      expect(entry.items[0].placeholders.length).toBeGreaterThan(0);
    }
  });

  it('chọn đoạn gốc theo vị trí gap: dự án (ghép điểm nổi bật), dự án không tồn tại, mục Kỹ năng, hoặc chữ người dùng gửi lên', async () => {
    const sourceFor = async (locations: unknown[], sourceText?: string) => {
      const { service } = build({ assessment: { gapActions: [gap({ locations })] } });
      const entry = await service.suggestRewrite('u1', 'fa-1', { requirementId: 'REQ-01', sourceText });
      return entry.items[0].original;
    };
    expect(await sourceFor([{ kind: 'PROJECT', index: 0, title: 'Ví' }])).toBe('Xây dựng API thanh toán Thiết kế API Xử lý trùng giao dịch');
    expect(await sourceFor([{ kind: 'PROJECT', index: 9, title: 'Không có' }])).toBe('');
    expect(await sourceFor([{ kind: 'SKILL_SECTION', index: 0, title: '' }])).toBe('');
    expect(await sourceFor([])).toBe('');
    expect(await sourceFor([{ kind: 'EXPERIENCE', index: 0, title: '' }], '  Viết API bằng Node.js  ')).toBe('Viết API bằng Node.js');
  });

  it('QUANTIFY không thêm kỹ năng đích vào danh sách được phép', async () => {
    const { service } = build({
      assessment: { gapActions: [gap({ type: 'QUANTIFY' })] },
      ai: { suggestions: [{ suggested: 'Viết API thanh toán bằng Docker', rationale: '' }] },
    });
    const entry = await service.suggestRewrite('u1', 'fa-1', { requirementId: 'REQ-01' });
    expect(entry.mode).toBe('TEMPLATE');
    expect(entry.rejectedCount).toBe(1);
  });
});

describe('CvTailoringService.confirm', () => {
  it('yêu cầu không có trong báo cáo → 404', async () => {
    const { service } = build();
    await expect(service.confirm('u1', 'fa-1', 'REQ-404', 'HAVE')).rejects.toMatchObject({ code: 'REQUIREMENT_NOT_FOUND' });
  });

  it('ghi câu trả lời (thay câu trả lời cũ cùng yêu cầu) và tính lại gap', async () => {
    const { service, repo, fitAssessmentService } = build({
      assessment: { confirmations: [{ requirementId: 'REQ-01', answer: 'NOT_HAVE', answeredAt: new Date(0) }, { requirementId: 'REQ-02', answer: 'HAVE' }] },
    });
    await service.confirm('u1', 'fa-1', 'REQ-01', 'HAVE');
    const patch = repo.update.mock.calls[0][1];
    expect(patch.confirmations.map((c: any) => `${c.requirementId}:${c.answer}`)).toEqual(['REQ-02:HAVE', 'REQ-01:HAVE']);
    expect(fitAssessmentService.gapActionsFor).toHaveBeenCalledTimes(1);
    expect(patch.gapActions).toHaveLength(1);
  });
});

describe('CvTailoringService.compare', () => {
  it('không có lần đánh giá trước, hoặc bản trước đã mất → null; có → so sánh kèm nhãn yêu cầu', async () => {
    expect(await build().service.compare('u1', 'fa-1')).toBeNull();
    expect(await build({ assessment: { previousAssessmentId: 'fa-gone' } }).service.compare('u1', 'fa-1')).toBeNull();
    const result = await build({ assessment: { previousAssessmentId: 'fa-prev' } }).service.compare('u1', 'fa-1');
    expect(result).toEqual({ sentinel: 'comparison' });
    const labels = compareAssessments.mock.calls.at(-1)![2] as Map<string, string>;
    expect(labels.get('REQ-01')).toBe('Có kinh nghiệm Docker');
  });
});
