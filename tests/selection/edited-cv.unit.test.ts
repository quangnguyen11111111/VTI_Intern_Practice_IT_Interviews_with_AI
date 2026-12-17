// Tác dụng: Kiểm thử dựng "CV dùng để phỏng vấn" từ hồ sơ gốc + bản CV theo JD đã sửa (MATCH-4).
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { claimKey, loadEditedCv, pickClaimToVerify } from '../../src/services/selection/edited-cv';
import { buildInitialDraft, sanitizeDraft, TailoredCvDraft } from '../../src/services/fit/TailoredCvService';

const id = () => new mongoose.Types.ObjectId();
const react = id();
const node = id();
const kafka = id();
const docker = id();
const nodes = [
  { _id: react, code: 'REACT', name: { en: 'React', vi: 'React' }, aliases: ['react', 'reactjs'] },
  { _id: node, code: 'NODEJS', name: { en: 'Node.js', vi: 'Node.js' }, aliases: ['node.js', 'nodejs'] },
  { _id: kafka, code: 'KAFKA', name: { en: 'Kafka', vi: 'Kafka' }, aliases: ['kafka'] },
  // Tên hiển thị không nằm trong alias: vẫn phải nhận ra khi đứng riêng ở mục Kỹ năng.
  { _id: docker, code: 'DOCKER', name: { en: 'Containerisation', vi: 'Đóng gói container' }, aliases: ['docker'] },
];
const repo = { findAllActive: async () => nodes } as never;

const LONG = `Xây dựng luồng thanh toán bằng Node.js ${'rất chi tiết '.repeat(40)}`.trim(); // > 300 ký tự: bị sanitizeDraft cắt

const cv = {
  totalYears: 2,
  skills: [react, node, docker].map((skillId) => ({ skillId, evidence: 'EXPLICIT', source: 'SKILL_SECTION', strength: 0.5, mentions: 1 })),
  experiences: [
    { title: 'Backend Developer', company: 'ABC', fromYear: 2023, toYear: null, skillIds: [node], hasQuantifiedImpact: false, bullets: ['Viết API đơn hàng bằng Node.js'] },
  ],
  projects: [
    { title: 'Cổng thanh toán', summary: LONG, skillIds: [node], role: 'Backend' },
    { title: 'Trang quản trị', summary: 'Trang quản trị bằng React', skillIds: [react], role: null },
  ],
  educations: [],
  certifications: [],
  interviewInsights: {
    currentTitle: 'Backend Developer',
    seniority: 'JUNIOR',
    summary: 'Lập trình viên backend',
    primaryDomain: null,
    techStack: { languages: [], frameworks: ['React'], databases: [], cloudDevops: ['Docker'], tools: ['Công cụ nội bộ'] },
    businessDomains: [],
    keyAchievements: [],
    projectHighlights: [
      { name: 'Cổng thanh toán', role: null, teamSize: 4, technologies: ['Node.js'], responsibilities: null, challenges: 'Giao dịch trùng' },
      { name: 'Trang quản trị', role: null, teamSize: null, technologies: ['React'], responsibilities: null, challenges: 'Bảng dữ liệu lớn' },
    ],
    strengths: [],
    gapsToVerify: ['Chưa nêu số liệu'],
    languages: [],
    softSkills: [],
    interviewFocusAreas: [],
  },
};
const jd = {
  requirements: [
    { id: 'REQ-1', rawLabel: 'Node.js', skillIds: [node], necessity: 'MUST', minYears: null, weight: 1, category: 'TECH' },
    { id: 'REQ-2', rawLabel: 'Kafka', skillIds: [kafka], necessity: 'MUST', minYears: null, weight: 0.9, category: 'TECH' },
  ],
};
const jdSkillIds = new Set([node, kafka].map(String));

const saved = (): TailoredCvDraft =>
  sanitizeDraft(
    buildInitialDraft({
      cv: cv as never,
      jd: jd as never,
      gapActions: [],
      breakdown: [],
      skillName: (skillId) => nodes.find((n) => String(n._id) === skillId)?.name.vi ?? null,
    })
  );
const load = (draft: TailoredCvDraft | null) =>
  loadEditedCv(
    { tailoredCv: draft && { ...draft, updatedAt: new Date() }, gapActions: [], breakdown: [] } as never,
    cv as never,
    jd as never,
    repo
  );
const skillIdsOf = (skills: { skillId: unknown }[]) => skills.map((s) => String(s.skillId)).sort();

describe('loadEditedCv', () => {
  it('chưa lưu bản nào, hoặc bản đã lưu không khác bản nháp đầu (kể cả câu dài bị cắt) → null, dùng CV gốc', async () => {
    expect(await load(null)).toBeNull();
    expect(await load(saved())).toBeNull();
  });

  it('câu mới viết: thành câu cần kiểm chứng, kỹ năng mới vào CV; câu cũ chỉ đổi dấu câu thì không tính', async () => {
    const draft = saved();
    draft.experiences[0].bullets = ['Viết API đơn hàng, bằng Node.js.', 'Dùng Kafka đồng bộ đơn hàng giữa 3 dịch vụ'];
    const edited = (await load(draft))!;

    expect(edited.newClaims).toEqual([
      { kind: 'EXPERIENCE', index: 0, title: 'Backend Developer', text: 'Dùng Kafka đồng bộ đơn hàng giữa 3 dịch vụ', skillIds: [String(kafka)] },
    ]);
    expect(edited.addedSkillIds).toEqual([String(kafka)]);
    expect(skillIdsOf(edited.cv.skills)).toEqual([react, node, docker, kafka].map(String).sort());
    expect(edited.cv.experiences[0].skillIds.map(String)).toEqual([String(node), String(kafka)]);
    expect(edited.cv.experiences[0].fromYear).toBe(2023);
    // Phần không sửa giữ nguyên như CV gốc.
    expect(edited.cv.projects).toEqual(cv.projects);
    expect(edited.cv.interviewInsights).toEqual(cv.interviewInsights);
    expect(pickClaimToVerify(edited, jdSkillIds)?.text).toContain('Kafka');
  });

  it('câu còn ô [...] chưa điền không phải lời khẳng định: không hỏi, không tính kỹ năng', async () => {
    const draft = saved();
    draft.experiences[0].bullets.push('Dùng Kafka để [việc đã làm], đạt [kết quả]');
    const edited = (await load(draft))!;
    expect(edited.newClaims).toEqual([]);
    expect(edited.addedSkillIds).toEqual([]);
    expect(skillIdsOf(edited.cv.skills)).not.toContain(String(kafka));
    expect(edited.cv.experiences[0].bullets).toEqual(['Viết API đơn hàng bằng Node.js']);
  });

  it('câu đề xuất chưa bấm Giữ: không hỏi, không tính kỹ năng (MATCH-6)', async () => {
    const draft = saved();
    const text = 'Dùng Kafka đồng bộ đơn hàng';
    draft.experiences[0].bullets.push(text);
    expect(await load({ ...draft, pending: [{ requirementId: 'REQ-2', actionType: 'SURFACE', text }] })).toBeNull();
    expect((await load(draft))?.newClaims.map((c) => c.text)).toEqual([text]);
  });

  it('xoá dự án và kỹ năng khỏi CV → không còn trong CV phỏng vấn lẫn bản tóm tắt; vị trí dự án gốc vẫn đúng', async () => {
    const draft = saved();
    draft.projects = [draft.projects[1]];
    draft.skills = draft.skills.filter((s) => s !== 'Đóng gói container');
    const edited = (await load(draft))!;
    expect(edited.cv.projects.map((p) => p.title)).toEqual(['Trang quản trị']);
    expect(edited.projectOrigins).toEqual([1]);
    expect(edited.cv.interviewInsights?.projectHighlights.map((h) => h.name)).toEqual(['Trang quản trị']);
    expect(edited.cv.interviewInsights?.techStack.cloudDevops).toEqual([]);
    expect(edited.cv.interviewInsights?.techStack.tools).toEqual(['Công cụ nội bộ']);
    // Node.js vẫn còn ở kinh nghiệm nên vẫn là kỹ năng của CV; Docker đã bị xoá hẳn.
    expect(skillIdsOf(edited.cv.skills)).toEqual([react, node].map(String).sort());
  });

  it('đổi tên dự án và bỏ câu thách thức → tên mới, không hỏi lại thách thức đã xoá; dự án thêm mới không có gốc', async () => {
    const draft = saved();
    draft.headline = 'Kỹ sư Backend';
    draft.projects[0].title = 'Payment Hub';
    draft.projects[0].bullets = draft.projects[0].bullets.filter((b) => b !== 'Giao dịch trùng');
    draft.projects.push({ title: 'Chatbot', subtitle: '', period: '', technologies: ['Kafka'], bullets: ['Viết chatbot hỗ trợ khách hàng'] });
    const edited = (await load(draft))!;
    expect(edited.projectOrigins).toEqual([0, 1, null]);
    expect(edited.cv.interviewInsights).toMatchObject({ currentTitle: 'Kỹ sư Backend', summary: 'Lập trình viên backend' });
    expect(edited.cv.interviewInsights?.projectHighlights[0]).toMatchObject({ name: 'Payment Hub', challenges: null, technologies: ['Node.js'] });
    expect(edited.cv.projects[2].skillIds.map(String)).toEqual([String(kafka)]);
    // Câu chatbot không nói tới kỹ năng JD nào → ô đào sâu CV vẫn chọn như cũ.
    expect(edited.newClaims.map((c) => c.text)).toEqual(['Viết chatbot hỗ trợ khách hàng']);
    expect(pickClaimToVerify(edited, jdSkillIds)).toBeNull();
  });

  it('nhiều câu mới: ưu tiên câu nêu kỹ năng JD mà CV gốc chưa có', async () => {
    const draft = saved();
    draft.experiences[0].bullets.push('Tối ưu API Node.js giảm 40% thời gian phản hồi', 'Dùng Kafka đồng bộ đơn hàng');
    expect(pickClaimToVerify(await load(draft), jdSkillIds)?.text).toBe('Dùng Kafka đồng bộ đơn hàng');
  });

  it('luân phiên qua các buổi (MATCH-5): chưa hỏi trước, hết thì câu hỏi lâu nhất, không lặp câu buổi ngay trước', async () => {
    const a = 'Dùng Kafka đồng bộ đơn hàng';
    const b = 'Tối ưu API Node.js giảm 40% thời gian phản hồi';
    const c = 'Viết worker Node.js gửi email';
    const draft = saved();
    draft.experiences[0].bullets.push(b, a, c);
    const edited = await load(draft);
    const history: (string | null)[] = [];
    const asked: (string | undefined)[] = [];
    for (let session = 0; session < 5; session += 1) {
      const claim = pickClaimToVerify(edited, jdSkillIds, history);
      asked.push(claim?.text);
      history.unshift(claim ? claimKey(claim.text) : null);
    }
    expect(asked).toEqual([a, b, c, a, b]);
  });

  it('chỉ có một câu mới: xen kẽ câu đó với câu hỏi dự án; sửa nội dung câu thì thành câu chưa hỏi', async () => {
    const draft = saved();
    draft.experiences[0].bullets.push('Dùng Kafka đồng bộ đơn hàng');
    const edited = await load(draft);
    const key = claimKey('dùng Kafka, đồng bộ đơn hàng.'); // khác hoa thường, dấu câu: vẫn là câu đó
    expect(pickClaimToVerify(edited, jdSkillIds, [key])).toBeNull();
    expect(pickClaimToVerify(edited, jdSkillIds, [null, key])?.text).toContain('Kafka');
    expect(pickClaimToVerify(edited, jdSkillIds, [claimKey('Dùng Kafka gửi thông báo')])?.text).toContain('Kafka');
  });
});
