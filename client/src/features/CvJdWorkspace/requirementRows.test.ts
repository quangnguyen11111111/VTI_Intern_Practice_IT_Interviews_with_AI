// Tác dụng: Kiểm thử hàm dựng danh sách yêu cầu JD (màu, bước tiếp theo, thứ tự, đếm) của màn hình đối chiếu MATCH-2.
import { describe, expect, it } from 'vitest';
import { buildRequirementRows, defaultOpenId, type RowInput } from './requirementRows';
import type { FitAssessment, JobRequirementProfile, TailoredCvDraft, TailoredCvInsert } from '../../types/intake';

const draft = (bullets: string[] = []): TailoredCvDraft => ({
  headline: '',
  summary: '',
  skills: [],
  achievements: [],
  experiences: [{ title: 'Dev', subtitle: '', period: '', technologies: [], bullets }],
  projects: [],
  educations: [],
  certifications: [],
  languages: [],
});

const jobProfile = {
  requirements: [
    { id: 'MET', rawLabel: 'Java', necessity: 'MUST' },
    { id: 'WEAK', rawLabel: 'PostgreSQL', necessity: 'MUST' },
    { id: 'ASK', rawLabel: 'AWS', necessity: 'NICE' },
    { id: 'LEARN', rawLabel: 'Kubernetes', necessity: 'MUST' },
    { id: 'SOFT', rawLabel: 'Làm việc nhóm', necessity: 'MUST' },
  ],
  responsibilities: [],
} as unknown as JobRequirementProfile;

const item = (requirementId: string, status: string) => ({ requirementId, status, matchedSkillId: null });
const gap = (requirementId: string, type: string, confirmation: string | null = null) => ({
  requirementId,
  type,
  necessity: 'MUST',
  reasonCode: 'X',
  locations: [],
  confirmation,
});
const insert = (requirementId: string, actionType: string, estimatedGain: number, text = 'Dùng PostgreSQL để [mô tả]') =>
  ({
    requirementId,
    actionType,
    estimatedGain,
    text,
    placeholders: [],
    requirementLabel: requirementId,
    skillName: requirementId,
    necessity: 'MUST',
    target: { kind: 'EXPERIENCE', index: 0 },
  }) as unknown as TailoredCvInsert;

const assessment = {
  _id: 'a1',
  breakdown: [item('MET', 'MET'), item('WEAK', 'PARTIAL'), item('ASK', 'MISSING'), item('LEARN', 'MISSING'), item('SOFT', 'UNVERIFIABLE')],
  gapActions: [gap('WEAK', 'SURFACE'), gap('ASK', 'CONFIRM'), gap('LEARN', 'LEARN')],
} as unknown as FitAssessment;

const base = (over: Partial<RowInput> = {}): RowInput => ({
  assessment,
  jobProfile,
  inserts: [insert('WEAK', 'SURFACE', 5), insert('ASK', 'CONFIRM', 7)],
  appliedIds: new Set(),
  draft: draft(),
  saving: false,
  insertedIds: new Set(),
  ...over,
});
const stepOf = (input: RowInput, id: string) => buildRequirementRows(input).rows.find((r) => r.id === id);

describe('buildRequirementRows', () => {
  it('gives each requirement one colour and one next step', () => {
    const rows = buildRequirementRows(base()).rows;
    expect(rows.map((r) => [r.id, r.color, r.step])).toEqual([
      ['ASK', 'MISSING', 'ASK'],
      ['WEAK', 'WEAK', 'SUGGEST'],
      ['LEARN', 'MISSING', 'LEARN'],
      ['SOFT', 'SOFT', 'SOFT'],
      ['MET', 'HAVE', 'DONE'],
    ]);
  });

  it('counts done requirements without soft skills', () => {
    const summary = buildRequirementRows(base());
    expect([summary.doneCount, summary.totalCount]).toEqual([1, 4]);
  });

  it('shows the score gain only where the next step can raise the score', () => {
    expect(stepOf(base(), 'ASK')?.gain).toBe(7);
    expect(stepOf(base(), 'WEAK')?.gain).toBe(5);
    expect(stepOf(base(), 'LEARN')?.gain).toBe(0);
  });

  it('turns green once the server counts the fix, and says it was fixed here', () => {
    const row = stepOf(base({ appliedIds: new Set(['WEAK']) }), 'WEAK');
    expect([row?.color, row?.step, row?.fixedHere]).toEqual(['HAVE', 'DONE', true]);
  });

  it('asks to fill the blanks while the applied sentence still has [..]', () => {
    expect(stepOf(base({ draft: draft(['Dùng PostgreSQL để [mô tả]']) }), 'WEAK')?.step).toBe('FILL');
  });

  it('shows "checking" right after applying while the draft is saving', () => {
    const input = base({ draft: draft(['Dùng PostgreSQL cho ví điện tử']), saving: true, insertedIds: new Set(['WEAK:SURFACE']) });
    expect(stepOf(input, 'WEAK')?.step).toBe('CHECKING');
  });

  it('marks an unscored requirement done once its sentence is in the CV (no second "Apply")', () => {
    const text = 'Ghi nhận lỗi kèm severity và priority trên Jira.';
    const inserts = [{ ...insert('WEAK', 'SURFACE', 0, text), skillName: null, requirementLabel: 'Biết viết bug report' } as TailoredCvInsert];
    expect(stepOf(base({ inserts }), 'WEAK')).toMatchObject({ step: 'SUGGEST', gain: 0 });
    expect(stepOf(base({ inserts, draft: draft([text]) }), 'WEAK')?.step).toBe('DONE');
    // Vừa áp dụng rồi sửa câu: vẫn xong; còn ô [...] thì chưa.
    const edited = { inserts, insertedIds: new Set(['WEAK:SURFACE']) };
    expect(stepOf(base({ ...edited, draft: draft(['Viết bug report trên Jira.']) }), 'WEAK')?.step).toBe('DONE');
    expect(stepOf(base({ ...edited, draft: draft(['Viết bug report cho [dự án].']) }), 'WEAK')?.step).toBe('SUGGEST');
  });

  it('waits for Keep while the suggestion is pending, never offers it again (MATCH-6)', () => {
    const pendingDraft = (text: string, actionType = 'SURFACE', requirementId = 'WEAK') => ({
      ...draft([text]),
      pending: [{ requirementId, actionType, text }],
    });
    const waiting = stepOf(base({ draft: pendingDraft('Dùng PostgreSQL cho ví điện tử') }), 'WEAK');
    expect(waiting).toMatchObject({ step: 'REVIEW', color: 'WEAK', gain: 5 });
    expect(stepOf(base({ draft: pendingDraft('Dùng PostgreSQL cho [dự án]') }), 'WEAK')?.step).toBe('FILL');
    const quantify = base({
      inserts: [insert('MET', 'QUANTIFY', 0, 'Giảm [x]% thời gian')],
      draft: pendingDraft('Giảm [x]% thời gian', 'QUANTIFY', 'MET'),
    });
    expect(stepOf(quantify, 'MET')).toMatchObject({ step: 'DONE', extra: null });
  });

  it('attaches the AI judgment (quote + reason) to its row, none for the others (FITJ-3)', () => {
    const judgment = { requirementId: 'WEAK', level: 'MOT_PHAN', listedOnly: false, quote: 'Dùng PostgreSQL', reason: 'Mới dùng ở dự án nhỏ', votes: ['MOT_PHAN', 'MOT_PHAN', 'DU'] } as const;
    const input = base({ assessment: { ...assessment, requirementJudgments: [{ ...judgment, votes: [...judgment.votes] }] } as FitAssessment });
    expect(stepOf(input, 'WEAK')?.judgment).toMatchObject({ level: 'MOT_PHAN', quote: 'Dùng PostgreSQL' });
    expect(stepOf(input, 'MET')?.judgment).toBeNull();
    expect(stepOf(base(), 'WEAK')?.judgment).toBeNull();
  });

  it('keeps an unfinished QUANTIFY tip as an extra on a met requirement', () => {
    const input = base({ inserts: [insert('MET', 'QUANTIFY', 0, 'Giảm [x]% thời gian')] });
    const row = stepOf(input, 'MET');
    expect([row?.step, row?.extra?.actionType]).toEqual(['DONE', 'QUANTIFY']);
  });
});

describe('defaultOpenId', () => {
  const rows = buildRequirementRows(base()).rows;

  it('opens the first row that still needs work', () => {
    expect(defaultOpenId(rows)).toBe('ASK');
  });

  it('opens the row named in ?req= when it exists', () => {
    expect(defaultOpenId(rows, 'MET')).toBe('MET');
    expect(defaultOpenId(rows, 'NOPE')).toBe('ASK');
  });
});
