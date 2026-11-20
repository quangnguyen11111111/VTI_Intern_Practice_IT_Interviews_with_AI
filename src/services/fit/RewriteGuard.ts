// Tác dụng: Kiểm tra bullet AI viết lại: loại nếu thêm số liệu/công nghệ không có trong CV gốc.
// Deterministic audit of AI-written CV bullets (0 token). A suggestion is dropped — never shown —
// when it introduces a number or a technology that is not backed by the candidate's own text.

const PLACEHOLDER = /\[[^[\]]{1,40}\]/g;
// Standalone numbers only: "S3", "EC2", "ES6" are names, not metrics.
const STANDALONE_NUMBER = /(?<![\p{L}\d])\d+(?:[.,]\d+)?(?![\p{L}\d])/gu;

export type RewriteRejectReason = 'INVENTED_NUMBER' | 'UNBACKED_SKILL' | 'UNCHANGED' | null;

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

export interface RewriteAuditInput {
  suggested: string;
  /** sourceText plus the names of allowed skills (so "Vue 3" does not trip the number check). */
  backingText: string;
  original: string;
  skillIdsInSuggestion: string[];
  allowedSkillIds: ReadonlySet<string>;
}

export function auditRewrite(input: RewriteAuditInput): RewriteRejectReason {
  const normalize = (v: string) => v.toLowerCase().replace(/\s+/g, ' ').trim();
  if (input.original && normalize(input.original) === normalize(input.suggested)) return 'UNCHANGED';
  if (hasInventedNumbers(input.suggested, input.backingText)) return 'INVENTED_NUMBER';
  if (input.skillIdsInSuggestion.some((id) => !input.allowedSkillIds.has(id))) return 'UNBACKED_SKILL';
  return null;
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
