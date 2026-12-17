// Tác dụng: Kiểm tra bullet AI viết lại: loại nếu thêm số liệu (chữ số hoặc chữ), công nghệ, vai trò
//   lãnh đạo hay bối cảnh (khách hàng, doanh nghiệp, production...) không có trong CV gốc, hoặc tráo công nghệ của câu gốc.
// Deterministic audit of AI-written CV bullets (0 token). A suggestion is dropped — never shown —
// when it introduces a fact that is not backed by the candidate's own text.
//
// F-04 (03/12/2026): trước đây chỉ kiểm số dạng chữ số + kỹ năng, nên "Trưởng nhóm, dẫn dắt cả team...
// phục vụ hàng nghìn người dùng" hay "bốn mươi phần trăm" đều lọt. Nay thêm 3 nhóm luật từ vựng:
//   - INVENTED_NUMBER: số viết bằng chữ ("bốn mươi", "hàng nghìn", "thousands", "phần trăm").
//   - INVENTED_ROLE: vai trò lãnh đạo ("trưởng nhóm", "dẫn dắt", "led", "mentor").
//   - INVENTED_CONTEXT: bối cảnh ("khách hàng", "doanh nghiệp", "thực tế", "production").
// Một từ chỉ bị coi là bịa khi CÙNG LUẬT không có trong văn bản gốc. Phát hiện trên chữ có dấu (chính
// xác: "ngắn" không bị hiểu là "ngàn"); đối chiếu văn bản gốc trên chữ bỏ dấu (rộng tay: CV gõ không dấu
// vẫn được tính là có).

const PLACEHOLDER = /\[[^[\]]{1,40}\]/g;
// Standalone numbers only: "S3", "EC2", "ES6" are names, not metrics.
const STANDALONE_NUMBER = /(?<![\p{L}\d])\d+(?:[.,]\d+)?(?![\p{L}\d])/gu;

export type RewriteRejectReason =
  | 'INVENTED_NUMBER'
  | 'INVENTED_ROLE'
  | 'INVENTED_CONTEXT'
  | 'UNBACKED_SKILL'
  | 'SWAPPED_SKILL'
  | 'UNCHANGED'
  | null;

export function extractPlaceholders(text: string): string[] {
  return [...new Set(text.match(PLACEHOLDER) ?? [])];
}

function numbersIn(text: string): string[] {
  return (text.replace(PLACEHOLDER, ' ').match(STANDALONE_NUMBER) ?? []).map((n) => n.replace(',', '.'));
}

/** True when `suggested` contains a metric that is neither in `backingText` nor a [placeholder]. */
export function hasInventedNumbers(suggested: string, backingText: string): boolean {
  const backed = new Set(numbersIn(backingText));
  return numbersIn(suggested).some((n) => !backed.has(n));
}

// ---------------------------------------------------------------------------------------------
// Luật từ vựng (F-04)
// ---------------------------------------------------------------------------------------------

/** Chữ thường, bỏ dấu tiếng Việt, gộp khoảng trắng: dạng dùng để ĐỐI CHIẾU với văn bản gốc. */
function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd');
}

/** Bọc mẫu bằng ranh giới từ Unicode (\b của JS không hiểu chữ có dấu). */
function wordRegex(source: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, 'u');
}

interface LexicalRule {
  id: string;
  reason: Exclude<RewriteRejectReason, null | 'UNBACKED_SKILL' | 'SWAPPED_SKILL' | 'UNCHANGED'>;
  /** Regex source viết có dấu, chữ thường. */
  source: string;
  /** Chữ số tương đương: văn bản gốc có số này thì từ được coi là có căn cứ ("2 dịch vụ" ↔ "hai dịch vụ"). */
  digit?: string;
  /** Văn bản gốc có ký tự "%" thì "phần trăm" / "percent" có căn cứ. */
  backedByPercent?: boolean;
}

// Số đếm nhỏ viết bằng chữ. Cố ý KHÔNG có "một" (= mạo từ "a") và "năm" (= "year");
// "năm mươi", "một nghìn" vẫn bị bắt nhờ "mươi", "nghìn".
const SMALL_NUMBERS: Array<[string, string]> = [
  ['hai', '2'], ['ba', '3'], ['bốn', '4'], ['sáu', '6'], ['bảy', '7'], ['tám', '8'], ['chín', '9'], ['mười', '10'],
  ['two', '2'], ['three', '3'], ['four', '4'], ['five', '5'], ['six', '6'], ['seven', '7'], ['eight', '8'],
  ['nine', '9'], ['ten', '10'], ['eleven', '11'], ['twelve', '12'], ['fifteen', '15'], ['twenty', '20'],
  ['thirty', '30'], ['forty', '40'], ['fifty', '50'],
];

const RAW_RULES: LexicalRule[] = [
  ...SMALL_NUMBERS.map(([word, digit]): LexicalRule => ({ id: `num-${word}`, reason: 'INVENTED_NUMBER', source: word, digit })),
  { id: 'num-percent', reason: 'INVENTED_NUMBER', source: 'phần trăm|percent(?:age)?', backedByPercent: true },
  { id: 'num-tens', reason: 'INVENTED_NUMBER', source: 'mươi|chục|dozens?' },
  { id: 'num-hundred', reason: 'INVENTED_NUMBER', source: 'trăm|hundreds?' },
  { id: 'num-thousand', reason: 'INVENTED_NUMBER', source: 'nghìn|ngàn|thousands?' },
  { id: 'num-million', reason: 'INVENTED_NUMBER', source: 'triệu|tỷ|tỉ|millions?|billions?' },

  // Vai trò lãnh đạo. "quản lý" đứng một mình KHÔNG có trong danh sách: "trang quản lý sản phẩm" là tên
  // chức năng, không phải vai trò. Tương tự "manage state" là kỹ thuật, chỉ bắt "manage(d) a team".
  { id: 'role-team-lead', reason: 'INVENTED_ROLE', source: 'trưởng nhóm|nhóm trưởng|trưởng dự án|trưởng phòng|team lead(?:er)?|tech lead|leader' },
  { id: 'role-lead-verb', reason: 'INVENTED_ROLE', source: 'dẫn dắt|lãnh đạo|chỉ đạo|(?:lead|leads|leading|led)(?! to)' },
  { id: 'role-manage-team', reason: 'INVENTED_ROLE', source: 'quản lý (?:nhóm|team|dự án|thành viên|nhân sự)|(?:manage|managed|managing) (?:a |the )?(?:team|project|people)' },
  { id: 'role-mentor', reason: 'INVENTED_ROLE', source: 'kèm cặp|hướng dẫn (?:thành viên|các bạn|nhân viên|junior|intern)|mentor(?:ed|ing|s)?|coach(?:ed|ing)?|supervis(?:e|ed|ing)|oversaw|spearhead(?:ed)?' },

  // Bối cảnh: biến đồ án môn học thành dự án thật cho khách hàng / doanh nghiệp.
  { id: 'ctx-client', reason: 'INVENTED_CONTEXT', source: 'khách hàng|đối tác|clients?|customers?' },
  { id: 'ctx-company', reason: 'INVENTED_CONTEXT', source: 'doanh nghiệp|công ty|enterprise|commercial|thương mại' },
  { id: 'ctx-real', reason: 'INVENTED_CONTEXT', source: 'thực tế|người dùng thật|real[- ]world|real users' },
  { id: 'ctx-production', reason: 'INVENTED_CONTEXT', source: 'production|môi trường thật|go[- ]live' },
  // MATCH-2 bước 4: thêm "chịu tải cao" / "high load" (thử Gemini thật: câu viết lại tự thêm "kiến trúc chịu tải cao").
  {
    id: 'ctx-scale',
    reason: 'INVENTED_CONTEXT',
    source:
      'quy mô lớn|large[- ]scale|high[- ]traffic|doanh thu|revenue|chịu tải cao|tải cao|tải lớn|lưu lượng (?:cao|lớn)|high[- ](?:load|concurrency)|heavy load',
  },
];
const LEXICAL_RULES: LexicalRule[] = RAW_RULES.map((rule) => ({ ...rule, source: rule.source.normalize('NFC') }));

const COMPILED_RULES = LEXICAL_RULES.map((rule) => ({
  rule,
  detect: new RegExp(wordRegex(rule.source).source, 'giu'),
  backed: wordRegex(fold(rule.source)),
}));

/**
 * Tìm từ chỉ số lượng / vai trò / bối cảnh có trong `suggested` mà `backingText` không có.
 * Trả về luật đầu tiên bị vi phạm (để lấy lý do), hoặc null.
 */
export function findInventedClaim(
  suggested: string,
  backingText: string
): { reason: LexicalRule['reason']; ruleId: string; term: string } | null {
  // [placeholder] là chỗ người dùng tự điền, không phải lời khẳng định của AI.
  // Giữ nguyên chữ hoa/thường (regex có cờ i) để còn nhận ra từ viết tắt.
  const text = suggested.replace(PLACEHOLDER, ' ').normalize('NFC').replace(/\s+/g, ' ');
  const foldedBacking = fold(backingText);
  const backingNumbers = new Set(numbersIn(backingText));
  const backingHasPercent = backingText.includes('%');

  for (const { rule, detect, backed } of COMPILED_RULES) {
    for (const match of text.matchAll(detect)) {
      // "BA" (Business Analyst) viết hoa là tên vai trò, không phải số 3.
      if (rule.digit && match[0].length >= 2 && match[0] === match[0].toUpperCase()) continue;
      const isBacked =
        backed.test(foldedBacking) ||
        (rule.digit !== undefined && backingNumbers.has(rule.digit)) ||
        (rule.backedByPercent === true && backingHasPercent);
      if (!isBacked) return { reason: rule.reason, ruleId: rule.id, term: match[0] };
      break; // luật này đã có căn cứ, sang luật khác
    }
  }
  return null;
}

export interface RewriteAuditInput {
  suggested: string;
  /** Candidate's own text (sourceText, section title) plus the names of allowed skills. Never the JD. */
  backingText: string;
  original: string;
  skillIdsInSuggestion: string[];
  allowedSkillIds: ReadonlySet<string>;
  /** Kỹ năng có trong đúng câu được viết lại; không truyền (câu mới) = bỏ qua luật tráo công nghệ. */
  originalSkillIds?: string[];
  /** RENAME: được thay tên kỹ năng CV (`from`) bằng tên JD (`to`). */
  rename?: { from: string; to: string } | null;
}

/**
 * MATCH-2 bước 5 (thử Gemini thật: "bằng ReactJS" → "bằng Next.js"): câu viết lại bỏ một công nghệ của câu gốc VÀ thêm
 * công nghệ khác là đổi sự thật, dù cả hai đều được phép nêu. Chỉ thêm (giữ đủ cái cũ) hoặc chỉ bớt thì không tính.
 */
function swapsSkill(input: RewriteAuditInput): boolean {
  if (!input.originalSkillIds) return false;
  const before = new Set(input.originalSkillIds);
  const after = new Set(input.skillIdsInSuggestion);
  const dropped = [...before].filter((id) => !after.has(id));
  const added = [...after].filter((id) => !before.has(id));
  const { rename } = input;
  const renamed = Boolean(rename && dropped.includes(rename.from) && added.includes(rename.to));
  return (
    dropped.some((id) => !(renamed && id === rename!.from)) && added.some((id) => !(renamed && id === rename!.to))
  );
}

export function auditRewrite(input: RewriteAuditInput): RewriteRejectReason {
  const normalize = (v: string) => v.toLowerCase().replace(/\s+/g, ' ').trim();
  if (input.original && normalize(input.original) === normalize(input.suggested)) return 'UNCHANGED';
  if (hasInventedNumbers(input.suggested, input.backingText)) return 'INVENTED_NUMBER';
  if (input.skillIdsInSuggestion.some((id) => !input.allowedSkillIds.has(id))) return 'UNBACKED_SKILL';
  if (swapsSkill(input)) return 'SWAPPED_SKILL';
  return findInventedClaim(input.suggested, input.backingText)?.reason ?? null;
}

export interface TemplateInput {
  action: 'SURFACE' | 'RENAME' | 'QUANTIFY';
  requirement: string;
  targetSkill: string | null;
  matchedSkill: string | null;
  sectionTitle: string | null;
  sourceText: string;
}

/** Fallback when AI is unavailable or every AI suggestion was rejected: a fill-in-the-blanks bullet. */
export function templateRewrite(input: TemplateInput): { suggested: string; rationale: string } {
  const where = input.sectionTitle ? ` trong "${input.sectionTitle}"` : '';
  const base = input.sourceText.trim().replace(/[.;\s]+$/, '');
  switch (input.action) {
    case 'RENAME': {
      const target = input.targetSkill ?? input.requirement;
      const alias = input.matchedSkill && input.matchedSkill !== target ? ` (${input.matchedSkill})` : '';
      return {
        suggested: `Phát triển [tính năng/module] bằng ${target}${alias}${where}, giúp [kết quả đo được].`,
        rationale: `JD gọi tên kỹ năng là "${target}"; dùng đúng tên này giúp người đọc và hệ thống lọc CV nhận ra ngay.`,
      };
    }
    case 'QUANTIFY':
      return {
        suggested: `${base || '[Mô tả công việc]'}, giúp [kết quả đo được, ví dụ: giảm X% thời gian xử lý / phục vụ N người dùng].`,
        rationale: 'Bổ sung kết quả đo được để nhà tuyển dụng thấy rõ tác động; hãy điền số liệu thật của bạn.',
      };
    case 'SURFACE':
    default:
      if (!input.targetSkill) {
        return {
          suggested: `Bổ sung vào CV: ${input.requirement} — [mức độ / chứng chỉ / năm đạt được].`,
          rationale: 'Yêu cầu này chưa xuất hiện trong CV; nêu rõ để nhà tuyển dụng không phải đoán.',
        };
      }
      return {
        suggested: `Sử dụng ${input.targetSkill} để [mô tả việc bạn đã làm]${where}, giúp [kết quả đo được].`,
        rationale: `Nêu "${input.targetSkill}" ngay trong kinh nghiệm/dự án (không chỉ ở mục Kỹ năng) để chứng minh bạn đã thực sự dùng.`,
      };
  }
}
