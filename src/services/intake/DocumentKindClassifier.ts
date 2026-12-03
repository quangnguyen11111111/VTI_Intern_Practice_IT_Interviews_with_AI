// Tác dụng: Chấm điểm 0 token "văn bản này giống CV hay giống JD" bằng tiêu đề mục và cụm từ đặc trưng,
//   để ParseQualityGuard từ chối file không phải CV/JD hoặc bị tải nhầm ô (CV ↔ JD) trước khi gọi AI.

export type DocumentKind = 'CV' | 'JD';

export interface DocumentKindScores {
  /** Số nhóm dấu hiệu CV khác nhau tìm thấy. */
  cv: number;
  /** Số nhóm dấu hiệu JD khác nhau tìm thấy. */
  jd: number;
  /** Tên các nhóm dấu hiệu đã khớp (chỉ dùng cho test/debug, không chứa nội dung văn bản). */
  cvSignals: string[];
  jdSignals: string[];
}

interface Signal {
  name: string;
  /** HEADING: chỉ tính khi đứng đầu một dòng như tiêu đề mục. ANYWHERE: tìm trong toàn văn bản. */
  mode: 'HEADING' | 'ANYWHERE';
  pattern: RegExp;
}

// Mẫu tiêu đề mục của CV, chạy trên văn bản đã bỏ dấu + chữ thường (xem normalizeForKind).
// Export để bộ trích xuất LEXICAL chia CV theo mục (cv-sections.ts, F-05) dùng chung một danh sách.
export const CV_HEADING_PATTERNS = {
  experience:
    /^(kinh nghiem( lam viec)?|work experience|experience|professional experience|employment history|qua trinh (cong tac|lam viec))/,
  education: /^(hoc van|trinh do hoc van|qua trinh hoc tap|education)/,
  skills: /^(ky nang( chuyen mon)?|(technical |hard |soft )?skills)/,
  projects: /^(du an( ca nhan| da tham gia| tieu bieu)?|(personal |key )?projects?)/,
  achievements:
    /^(chung chi|giai thuong|thanh tich|hoat dong( ngoai khoa)?|certifications?|certificates?|awards?|activities)/,
  objective:
    /^(muc tieu( nghe nghiep)?|career objective|objective|(professional )?summary|about me|gioi thieu ban than|tom tat ban than)/,
  personal: /^(thong tin ca nhan|personal (information|details)|so thich|hobbies|interests|nguoi tham chieu|references)/,
} as const;

// Mọi pattern chạy trên văn bản đã bỏ dấu + chữ thường (xem normalizeForKind).
const CV_SIGNALS: Signal[] = [
  { name: 'experience_heading', mode: 'HEADING', pattern: CV_HEADING_PATTERNS.experience },
  { name: 'education_heading', mode: 'HEADING', pattern: CV_HEADING_PATTERNS.education },
  { name: 'skills_heading', mode: 'HEADING', pattern: CV_HEADING_PATTERNS.skills },
  { name: 'projects_heading', mode: 'HEADING', pattern: CV_HEADING_PATTERNS.projects },
  { name: 'achievements_heading', mode: 'HEADING', pattern: CV_HEADING_PATTERNS.achievements },
  { name: 'objective_heading', mode: 'HEADING', pattern: CV_HEADING_PATTERNS.objective },
  { name: 'personal_heading', mode: 'HEADING', pattern: CV_HEADING_PATTERNS.personal },
  {
    name: 'date_range',
    mode: 'ANYWHERE',
    pattern: /(19|20)\d{2}\s*(-|–|—|~|to|den)\s*(\d{1,2}\s*[/.]\s*)?((19|20)\d{2}|nay|hien tai|present|now|current)/,
  },
  { name: 'degree', mode: 'ANYWHERE', pattern: /\bgpa\b|tot nghiep (loai|nam|\d)|\bcu nhan\b|\bbachelor\b|\bmaster of\b|\bthac si\b|sinh vien nam/ },
  { name: 'personal_facts', mode: 'ANYWHERE', pattern: /ngay sinh|date of birth|\bdob\b|gioi tinh|\bgender\b/ },
  { name: 'profile_link', mode: 'ANYWHERE', pattern: /linkedin\.com\/in\/|github\.com\/[a-z0-9-]+/ },
  {
    name: 'first_person',
    mode: 'ANYWHERE',
    pattern: /\btoi (da|co|la|mong muon|tung|duoc)\b|\bi (have|am|was|worked|developed|built|led|designed)\b/,
  },
];

const JD_SIGNALS: Signal[] = [
  {
    name: 'description_heading',
    mode: 'HEADING',
    pattern: /^(mo ta cong viec|chi tiet cong viec|job description|about the (job|role)|the role|job summary|job overview)/,
  },
  {
    name: 'requirements_heading',
    mode: 'HEADING',
    pattern: /^(yeu cau( cong viec| ung vien)?|job requirements|requirements?|qualifications|what we('re| are) looking for|who you are|must have)/,
  },
  {
    name: 'responsibilities_heading',
    mode: 'HEADING',
    pattern: /^(trach nhiem( cong viec)?|nhiem vu|responsibilities|key responsibilities|what you('ll| will) do|your role|job duties)/,
  },
  {
    name: 'benefits_heading',
    mode: 'HEADING',
    pattern: /^(quyen loi( duoc huong)?|phuc loi|che do( dai ngo| phuc loi)?|benefits|perks|what we offer|why join us)/,
  },
  { name: 'salary_heading', mode: 'HEADING', pattern: /^(muc luong|thu nhap|salary|compensation)/ },
  {
    name: 'location_heading',
    mode: 'HEADING',
    pattern: /^(dia diem( lam viec)?|noi lam viec|(work|job) location|thoi gian lam viec|working (hours|time)|hinh thuc lam viec)/,
  },
  {
    name: 'company_heading',
    mode: 'HEADING',
    pattern: /^(ve chung toi|about us|gioi thieu( ve)? cong ty|about the company|company overview)/,
  },
  {
    name: 'salary_amount',
    mode: 'ANYWHERE',
    pattern: /\d+\s*(trieu|usd)\b|\$\s?\d|\bup ?to \d|luong thang 13|\bthoa thuan\b|\bnegotiable\b|competitive salary/,
  },
  {
    name: 'apply',
    mode: 'ANYWHERE',
    pattern: /ung tuyen ngay|nop (ho so|cv)|gui cv|send (us )?(your )?(cv|resume)|apply (now|here|via|at)|how to apply|han nop/,
  },
  {
    name: 'hiring',
    mode: 'ANYWHERE',
    pattern: /\bung vien\b|ideal candidate|chung toi (dang )?(tim kiem|can|tuyen)|we('re| are) (looking for|hiring)|join (our|us)\b|gia nhap (doi|team|cong ty)|tuyen (gap|dung)/,
  },
  { name: 'years_required', mode: 'ANYWHERE', pattern: /(it nhat|toi thieu|tren|at least|minimum|min\.?)\s*\d+\+?\s*(nam|years?)\b/ },
  { name: 'preferred', mode: 'ANYWHERE', pattern: /\buu tien\b|nice to have|la (mot )?loi the|is a plus|\bpreferred\b|bonus point/ },
  {
    name: 'work_terms',
    mode: 'ANYWHERE',
    pattern: /thu 2 (den|-|toi) thu 6|monday (to|-) friday|bao hiem (xa hoi|suc khoe|y te)|nghi phep|team ?building|salary review|xet tang luong|health insurance|paid leave|annual leave/,
  },
];

export function normalizeForKind(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

// Bỏ ký hiệu đầu dòng ("-", "•", "1.", "#", "I.") để "1. KINH NGHIỆM" vẫn được coi là tiêu đề.
export const LEADING_MARKERS = /^[\s\-–•*#>|.)(\d]*(?:[ivx]+[.)]\s*)?/;

export function isHeadingMatch(line: string, pattern: RegExp): boolean {
  const match = line.match(pattern);
  if (!match) return false;
  const rest = line.slice(match[0].length);
  // Tiêu đề thật: đứng riêng một dòng ngắn, hoặc theo sau là dấu ":" / "-" / "(" ("Kỹ năng: React, Node.js").
  return /^\s*([:：\-–(]|$)/.test(rest) || line.length <= 40;
}

function collect(signals: Signal[], lines: string[], fullText: string): string[] {
  return signals
    .filter((signal) =>
      signal.mode === 'HEADING'
        ? lines.some((line) => isHeadingMatch(line, signal.pattern))
        : signal.pattern.test(fullText)
    )
    .map((signal) => signal.name);
}

export function scoreDocumentKind(rawText: string): DocumentKindScores {
  const normalized = normalizeForKind(rawText.replace(/\r\n/g, '\n'));
  const lines = normalized
    .split('\n')
    .map((line) => line.replace(LEADING_MARKERS, '').replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);
  const fullText = normalized.replace(/\s+/g, ' ');
  const cvSignals = collect(CV_SIGNALS, lines, fullText);
  const jdSignals = collect(JD_SIGNALS, lines, fullText);
  return { cv: cvSignals.length, jd: jdSignals.length, cvSignals, jdSignals };
}

/** Cần ít nhất ngần này nhóm dấu hiệu thì mới coi là đúng loại tài liệu. */
export const MIN_KIND_SIGNALS = 2;
/** Loại kia phải có ít nhất ngần này dấu hiệu, và hơn loại mong đợi ≥ KIND_MARGIN, mới coi là tải nhầm ô. */
export const SWAP_MIN_SIGNALS = 3;
export const KIND_MARGIN = 2;

export type KindVerdict = 'OK' | 'NOT_EXPECTED_KIND' | 'LOOKS_LIKE_OTHER_KIND';

export function judgeDocumentKind(scores: DocumentKindScores, expected: DocumentKind): KindVerdict {
  const own = expected === 'CV' ? scores.cv : scores.jd;
  const other = expected === 'CV' ? scores.jd : scores.cv;
  if (other >= SWAP_MIN_SIGNALS && other >= own + KIND_MARGIN) return 'LOOKS_LIKE_OTHER_KIND';
  if (own < MIN_KIND_SIGNALS) return 'NOT_EXPECTED_KIND';
  return 'OK';
}
