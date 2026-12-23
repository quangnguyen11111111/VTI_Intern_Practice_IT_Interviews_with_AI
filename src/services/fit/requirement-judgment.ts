// Tác dụng: Hàm thuần của người phán từng yêu cầu (FITJ-3): dựng hồ sơ CV đã bóc tách thành các mục chữ gửi AI, kiểm câu
//   trích có thật trong các mục đó, gộp các lần gọi bằng trung vị, và gắn phán quyết vào đầu vào FitEngine (0 token).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.5)
 * FitRequirementJudge.judge → renderCvForJudge (mục chữ) → [AI × FIT_JUDGE_RUNS] → combineJudgeRuns (checkVerdict từng
 * phán quyết: câu trích phải nằm trong một mục, `locateQuote`; rồi trung vị) → FitAssessmentService lưu
 * `requirementJudgments` → applyJudgments gắn `judged` vào FitEngineRequirement (cả khi tính lại điểm CV theo JD).
 */
import type { ICandidateProfile } from '../../models/candidate-profile.model';
import type { IRequirementJudgment } from '../../models/fit-assessment.model';
import type { FitJudgeCvSection, FitJudgeVerdict } from '../ai/fit-judge-prompt';
import { minimizeText } from '../ai/prompt-security';
import { FitEngineInput, JUDGE_LEVEL_RANK, JudgeLevel } from './FitEngine';
import { containsTerm } from './RequirementEvidenceMatcher';

/** Cần ít nhất ngần này phán quyết hợp lệ cho một yêu cầu mới dùng; ít hơn thì yêu cầu đó dùng công thức. */
export const FIT_JUDGE_MIN_VOTES = 2;
const MAX_LINE = 300;
const MAX_BULLETS = 8;
const MIN_FRAGMENT = 3;

export type JudgeCvInput = Pick<
  ICandidateProfile,
  'totalYears' | 'skills' | 'experiences' | 'projects' | 'educations' | 'certifications' | 'unmappedTerms' | 'interviewInsights'
>;

const clean = (value: string | null | undefined) => (value ? minimizeText(value).replace(/\s+/g, ' ').slice(0, MAX_LINE) : '');
const unique = (values: string[]) => [...new Set(values.filter(Boolean))];

/**
 * Hồ sơ CV đã bóc tách → các mục chữ cho người phán. Chỉ dùng điều CV ghi (chức danh, mốc năm, gạch đầu dòng, công nghệ,
 * học vấn...), KHÔNG gửi phần AI tự nhận xét lúc bóc tách (tóm tắt, điểm mạnh, chỗ cần kiểm), để người phán không chấm lại
 * nhận xét của AI. Mục Kỹ năng chỉ gồm kỹ năng ở mục Kỹ năng của CV (luật "chỉ liệt kê" dựa vào điều này).
 */
export function renderCvForJudge(cv: JudgeCvInput, nameOf: (skillId: string) => string | null): FitJudgeCvSection[] {
  const sections: FitJudgeCvSection[] = [];
  const add = (kind: FitJudgeCvSection['kind'], title: string, lines: string[]) => {
    const kept = lines.map(clean).filter(Boolean);
    if (kept.length > 0) sections.push({ id: `S${sections.length + 1}`, kind, title, lines: kept });
  };
  const names = (ids: { toString(): string }[] | undefined) =>
    unique((ids ?? []).map((id) => nameOf(id.toString()) ?? '')).join(', ');
  const insights = cv.interviewInsights ?? null;

  add('OVERVIEW', 'TỔNG QUAN', [
    insights?.currentTitle ? `Chức danh hiện tại: ${insights.currentTitle}` : '',
    cv.totalYears !== null && cv.totalYears !== undefined ? `Tổng số năm kinh nghiệm làm việc: ${cv.totalYears}` : '',
    insights?.businessDomains?.length ? `Lĩnh vực đã làm: ${insights.businessDomains.join(', ')}` : '',
  ]);

  const listed = cv.skills.filter((s) => (s.listedInSkillsSection ?? s.source === 'SKILL_SECTION'));
  add('SKILLS', 'KỸ NĂNG (mục Kỹ năng của CV)', [
    names(listed.map((s) => s.skillId)),
    cv.unmappedTerms?.length ? `Khác: ${unique(cv.unmappedTerms).slice(0, 30).join(', ')}` : '',
  ]);

  (cv.experiences ?? []).forEach((e, index) => {
    const period =
      e.fromYear !== null && e.fromYear !== undefined ? ` (${e.fromYear}–${e.toYear ?? 'nay'})` : e.toYear ? ` (đến ${e.toYear})` : '';
    const used = names(e.skillIds);
    add('EXPERIENCE', `KINH NGHIỆM ${index + 1}`, [
      `${[e.title, e.company].filter(Boolean).join(' — ')}${period}`,
      ...(e.bullets ?? []).slice(0, MAX_BULLETS),
      used ? `Công nghệ dùng: ${used}` : '',
    ]);
  });

  const highlights = [...(insights?.projectHighlights ?? [])];
  (cv.projects ?? []).forEach((p, index) => {
    const at = highlights.findIndex((h) => containsTerm(h.name, p.title) || containsTerm(p.title, h.name));
    const h = at >= 0 ? highlights.splice(at, 1)[0] : null;
    const used = unique([names(p.skillIds), ...(h?.technologies ?? [])]).join(', ');
    add('PROJECT', `DỰ ÁN ${index + 1}`, [
      `${p.title}${p.role || h?.role ? ` (vai trò: ${p.role || h?.role})` : ''}${h?.teamSize ? ` — nhóm ${h.teamSize} người` : ''}`,
      p.summary,
      h?.responsibilities ?? '',
      h?.challenges ?? '',
      used ? `Công nghệ dùng: ${used}` : '',
    ]);
  });
  // Dự án nổi bật không khớp tên dự án nào (bóc tách ghi riêng): vẫn là điều CV nêu.
  highlights.forEach((h, index) =>
    add('PROJECT', `DỰ ÁN KHÁC ${index + 1}`, [
      `${h.name}${h.role ? ` (vai trò: ${h.role})` : ''}${h.teamSize ? ` — nhóm ${h.teamSize} người` : ''}`,
      h.responsibilities ?? '',
      h.challenges ?? '',
      h.technologies?.length ? `Công nghệ dùng: ${h.technologies.join(', ')}` : '',
    ])
  );

  add('ACHIEVEMENT', 'THÀNH TÍCH', insights?.keyAchievements ?? []);
  add(
    'EDUCATION',
    'HỌC VẤN',
    (cv.educations ?? []).map((e) => `${[e.degree, e.field].filter(Boolean).join(' ')}${e.graduationYear ? ` (${e.graduationYear})` : ''}`)
  );
  add('CERT', 'CHỨNG CHỈ', (cv.certifications ?? []).map((c) => `${c.name}${c.year ? ` (${c.year})` : ''}`));
  add('LANGUAGE', 'NGOẠI NGỮ', (insights?.languages ?? []).map((l) => `${l.language}${l.level ? `: ${l.level}` : ''}`));
  return sections;
}

/** So câu trích không phân biệt hoa thường, khoảng trắng, dấu ngoặc kép. */
export function normalizeForQuote(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[“”"‘’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const TRIM_PUNCT = /^[\s.,;:!?\-–—•*·()[\]]+|[\s.,;:!?\-–—•*·()[\]]+$/g;

/**
 * Mục chứa câu trích, hoặc null nếu câu trích không có thật. Câu trích có "..." thì từng đoạn phải nằm trong cùng một mục.
 * Một câu có trong nhiều mục: ưu tiên mục không phải Kỹ năng (để "React" có ở cả mục Kỹ năng lẫn kinh nghiệm không bị
 * coi là chỉ liệt kê).
 */
export function locateQuote(sections: FitJudgeCvSection[], quote: string): FitJudgeCvSection | null {
  const fragments = normalizeForQuote(quote)
    .split(/\.{3,}|…/)
    .map((f) => f.replace(TRIM_PUNCT, '').trim())
    .filter((f) => f.length > 0);
  if (fragments.length === 0 || fragments.some((f) => f.length < MIN_FRAGMENT)) return null;
  const matching = sections.filter((s) => {
    const text = normalizeForQuote(s.lines.join(' \n '));
    return fragments.every((f) => text.includes(f));
  });
  return matching.find((s) => s.kind !== 'SKILLS') ?? matching[0] ?? null;
}

export interface CheckedVerdict {
  id: string;
  level: JudgeLevel;
  quotes: { text: string; kind: FitJudgeCvSection['kind'] }[];
  reason: string;
}

/**
 * Một phán quyết của một lần gọi. KHONG_XET → null (AI không xét: không tính phiếu). DU / MOT_PHAN / CHUYEN_DOI cần ít
 * nhất một câu trích có thật, không thì bỏ (chống bịa bằng chứng). KHONG_CO không cần câu trích.
 */
export function checkVerdict(verdict: FitJudgeVerdict, sections: FitJudgeCvSection[]): CheckedVerdict | null {
  if (verdict.level === 'KHONG_XET') return null;
  const quotes = verdict.quotes
    .map((text) => ({ text: text.slice(0, 300), section: locateQuote(sections, text) }))
    .filter((q): q is { text: string; section: FitJudgeCvSection } => q.section !== null)
    .map((q) => ({ text: q.text, kind: q.section.kind }));
  if (verdict.level !== 'KHONG_CO' && quotes.length === 0) return null;
  return { id: verdict.id, level: verdict.level, quotes: verdict.level === 'KHONG_CO' ? [] : quotes, reason: verdict.reason };
}

/**
 * Gộp các lần gọi thành một phán quyết mỗi yêu cầu: trung vị theo thứ bậc (số phiếu chẵn lấy mức thấp hơn, thận trọng).
 * Câu trích / lý do lấy từ một lần gọi cho đúng mức trung vị, ưu tiên lần có câu trích ngoài mục Kỹ năng. "Chỉ liệt kê"
 * khi mọi câu trích của các lần cho mức trung vị đều nằm ở mục Kỹ năng.
 */
export function combineJudgeRuns(
  runs: FitJudgeVerdict[][],
  sections: FitJudgeCvSection[],
  requirementIds: string[]
): IRequirementJudgment[] {
  const judgments: IRequirementJudgment[] = [];
  for (const requirementId of requirementIds) {
    const checked = runs
      .map((run) => run.find((v) => v.id === requirementId))
      .map((v) => (v ? checkVerdict(v, sections) : null))
      .filter((v): v is CheckedVerdict => v !== null);
    if (checked.length < FIT_JUDGE_MIN_VOTES) continue;
    const sorted = [...checked].sort((a, b) => JUDGE_LEVEL_RANK[a.level] - JUDGE_LEVEL_RANK[b.level]);
    const level = sorted[Math.floor((sorted.length - 1) / 2)].level;
    const atMedian = checked.filter((v) => v.level === level);
    const outsideSkills = (v: CheckedVerdict) => v.quotes.some((q) => q.kind !== 'SKILLS');
    const chosen = atMedian.find(outsideSkills) ?? atMedian[0];
    judgments.push({
      requirementId,
      level,
      listedOnly: level !== 'KHONG_CO' && !atMedian.some(outsideSkills),
      quote: chosen.quotes.find((q) => q.kind !== 'SKILLS')?.text ?? chosen.quotes[0]?.text ?? null,
      reason: chosen.reason,
      votes: checked.map((v) => v.level),
    });
  }
  return judgments;
}

/** Gắn phán quyết đã lưu vào đầu vào FitEngine (yêu cầu không có phán quyết giữ công thức). */
export function applyJudgments(
  input: FitEngineInput,
  judgments: ReadonlyArray<Pick<IRequirementJudgment, 'requirementId' | 'level' | 'listedOnly'>> | null | undefined
): FitEngineInput {
  if (!judgments?.length) return input;
  const byId = new Map(judgments.map((j) => [j.requirementId, j]));
  return {
    ...input,
    requirements: input.requirements.map((r) => {
      const j = byId.get(r.id);
      return j ? { ...r, judged: { level: j.level, listedOnly: Boolean(j.listedOnly) } } : r;
    }),
  };
}
