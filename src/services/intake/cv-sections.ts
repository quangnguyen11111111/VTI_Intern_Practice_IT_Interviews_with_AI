// Tác dụng: Chia chữ CV thành từng dòng kèm mục chứa nó (Kỹ năng / Kinh nghiệm / Dự án / Học vấn / Chứng chỉ /
//   khác) bằng tiêu đề mục, 0 token, và chọn nguồn kỹ năng cho bản LEXICAL (`lexicalSkillSource`): kỹ năng
//   "chỉ được liệt kê" hay "có dùng" (F-05).
import { CV_HEADING_PATTERNS, isHeadingMatch, LEADING_MARKERS, normalizeForKind } from './DocumentKindClassifier';

/**
 * OTHER: phần đầu CV trước tiêu đề đầu tiên (tên, chức danh), Mục tiêu / Giới thiệu, Thông tin cá nhân.
 * Nhắc kỹ năng ở đó chỉ là lời tự giới thiệu, không phải bằng chứng đã dùng.
 */
export type CvSectionKind = 'SKILLS' | 'EXPERIENCE' | 'PROJECT' | 'EDUCATION' | 'CERT' | 'OTHER';

export interface CvSectionLine {
  text: string;
  section: CvSectionKind;
}

export interface CvSections {
  lines: CvSectionLine[];
  /** false: không nhận ra tiêu đề mục nào → không biết dòng nào là "liệt kê", người gọi không được phạt. */
  hasHeadings: boolean;
}

// Thứ tự thử: mục có bằng chứng trước, "Kỹ năng" sau, rồi các mục chỉ là lời giới thiệu.
const HEADING_TO_SECTION: Array<[RegExp, CvSectionKind]> = [
  [CV_HEADING_PATTERNS.experience, 'EXPERIENCE'],
  [CV_HEADING_PATTERNS.projects, 'PROJECT'],
  [CV_HEADING_PATTERNS.education, 'EDUCATION'],
  [CV_HEADING_PATTERNS.achievements, 'CERT'],
  [CV_HEADING_PATTERNS.skills, 'SKILLS'],
  [CV_HEADING_PATTERNS.objective, 'OTHER'],
  [CV_HEADING_PATTERNS.personal, 'OTHER'],
];

/** Mục mà nhắc tới kỹ năng được coi là bằng chứng đã dùng. */
export const EVIDENCE_SECTIONS: ReadonlySet<CvSectionKind> = new Set(['EXPERIENCE', 'PROJECT', 'EDUCATION', 'CERT']);

export type CandidateSkillSource = 'SKILL_SECTION' | 'EXPERIENCE' | 'PROJECT' | 'EDUCATION' | 'CERT';

/**
 * Nguồn của một kỹ năng trong bản LEXICAL = mục có bằng chứng mạnh nhất nhắc tới nó
 * (Kinh nghiệm > Dự án > Học vấn > Chứng chỉ). Chỉ có ở mục Kỹ năng / phần giới thiệu → SKILL_SECTION
 * ("chỉ được liệt kê", FitEngine hạ hệ số). CV không có tiêu đề mục nào nhận ra được → không biết → EXPERIENCE
 * (không phạt, giữ điểm như trước F-05).
 */
export function lexicalSkillSource(sections: ReadonlySet<CvSectionKind>, hasHeadings: boolean): CandidateSkillSource {
  if (!hasHeadings) return 'EXPERIENCE';
  if (sections.has('EXPERIENCE')) return 'EXPERIENCE';
  if (sections.has('PROJECT')) return 'PROJECT';
  if (sections.has('EDUCATION')) return 'EDUCATION';
  if (sections.has('CERT')) return 'CERT';
  return 'SKILL_SECTION';
}

// "Kỹ năng sử dụng: React" / "Skills used: React": dòng liệt kê công nghệ của MỘT kinh nghiệm / dự án.
const SKILLS_USED_LINE = /^(ky nang|skills?) (su dung|da dung|ap dung|used|applied)\b/;

function headingSection(rawLine: string): { section: CvSectionKind; skillsUsedLine: boolean } | null {
  const line = normalizeForKind(rawLine).replace(LEADING_MARKERS, '').replace(/\s+/g, ' ').trim();
  if (!line) return null;
  for (const [pattern, section] of HEADING_TO_SECTION) {
    if (isHeadingMatch(line, pattern)) return { section, skillsUsedLine: SKILLS_USED_LINE.test(line) };
  }
  return null;
}

/**
 * Mỗi dòng thuộc mục của tiêu đề gần nhất phía trên. Dòng tiêu đề có nội dung sau dấu ":" ("Kỹ năng: React, Node.js")
 * thuộc luôn mục mới. Không nhận ra tiêu đề nào thì mọi dòng là OTHER và `hasHeadings = false`.
 * Ngoại lệ: dòng "Kỹ năng sử dụng: React, Node.js" nằm TRONG một kinh nghiệm / dự án là công nghệ đã dùng ở đó,
 * nên vẫn thuộc mục kinh nghiệm / dự án và không mở mục Kỹ năng mới. "Kỹ năng: ..." trơn thì vẫn mở mục Kỹ năng.
 */
export function splitCvBySection(text: string): CvSections {
  let current: CvSectionKind = 'OTHER';
  let hasHeadings = false;
  const lines: CvSectionLine[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const heading = headingSection(raw);
    const skillsLineInsideWork =
      heading?.skillsUsedLine === true && (current === 'EXPERIENCE' || current === 'PROJECT');
    if (heading && !skillsLineInsideWork) {
      current = heading.section;
      hasHeadings = true;
    }
    lines.push({ text: raw, section: current });
  }
  return { lines, hasHeadings };
}
