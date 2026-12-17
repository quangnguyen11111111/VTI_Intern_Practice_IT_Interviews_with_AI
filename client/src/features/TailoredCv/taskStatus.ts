// Tác dụng: Hàm thuần cho biết mỗi việc "Thêm vào CV" đang ở trạng thái nào (đã tính điểm / đã có nhưng mục không cộng
//   điểm / đang lưu / còn chỗ [...] chưa điền / chưa làm), để thẻ việc tự đánh dấu và nói rõ vì sao chưa xong (MATCH-1
//   bước 3). Điểm vẫn chỉ do server quyết định (`projection.appliedRequirementIds`); hàm này không tự cộng điểm.
import type { TailoredCvDraft, TailoredCvInsert } from '../../types/intake';

export type TaskStatus = 'SCORED' | 'DONE_UNSCORED' | 'NEEDS_FILL' | 'CHECKING' | 'TODO';

export interface TaskStatusContext {
  draft: TailoredCvDraft;
  appliedIds: ReadonlySet<string>;
  /** Bản nháp đang chờ lưu / đang lưu: server chưa tính lại điểm. */
  saving: boolean;
  /** Việc này vừa được bấm "Thêm vào CV" trong phiên này. */
  inserted: boolean;
}

// Cùng quy tắc với server (TailoredCvService.PLACEHOLDER): câu còn [..] không được tính là bằng chứng.
const PLACEHOLDER = /\[(?!REDACTED\])[^[\]]{1,40}\]/;
// Cùng quy tắc với RewriteGuard: "S3", "EC2" là tên, không phải số liệu.
const STANDALONE_NUMBER = /(?<![\p{L}\d])\d+(?:[.,]\d+)?(?![\p{L}\d])/u;

const normalize = (value: string) => value.normalize('NFKC').toLowerCase();

/** Gạch đầu dòng của mục mà việc này nhắm tới (kinh nghiệm / dự án); không có mục thì rỗng. */
export const targetBullets = (draft: TailoredCvDraft, insert: TailoredCvInsert): string[] => {
  if (!insert.target) return [];
  const entries = insert.target.kind === 'EXPERIENCE' ? draft.experiences : draft.projects;
  return entries[insert.target.index]?.bullets ?? [];
};

/**
 * Server chỉ tính điểm lại cho SURFACE / RENAME có điểm tăng (khớp tên kỹ năng trong câu người dùng viết);
 * QUANTIFY và yêu cầu chưa nhận diện được kỹ năng thì không đổi điểm, nên được coi là xong khi CV đã có câu phù hợp.
 */
export const isScorable = (insert: TailoredCvInsert) =>
  (insert.actionType === 'SURFACE' || insert.actionType === 'RENAME') && insert.estimatedGain > 0;

export function taskStatus(insert: TailoredCvInsert, ctx: TaskStatusContext): TaskStatus {
  if (ctx.appliedIds.has(insert.requirementId)) return 'SCORED';
  const bullets = targetBullets(ctx.draft, insert);
  const filled = bullets.filter((b) => b.trim() && !PLACEHOLDER.test(b));
  // Chỉ xét câu của CHÍNH việc này (còn nguyên chỗ [..]); nhiều việc có thể cùng nhắm một mục kinh nghiệm.
  if (PLACEHOLDER.test(insert.text) && bullets.includes(insert.text)) return 'NEEDS_FILL';

  if (isScorable(insert)) return ctx.saving && ctx.inserted ? 'CHECKING' : 'TODO';

  if (insert.actionType === 'QUANTIFY') {
    return filled.some((b) => STANDALONE_NUMBER.test(b)) ? 'DONE_UNSCORED' : 'TODO';
  }
  // Câu gợi ý đã nằm trong CV (hoặc vừa áp dụng rồi sửa, không còn ô trống): xong, đừng mời chèn câu đó lần nữa.
  const allFilled = bullets.every((b) => !PLACEHOLDER.test(b));
  if (filled.some((b) => b.trim() === insert.text.trim()) || (ctx.inserted && allFilled)) return 'DONE_UNSCORED';
  const terms = [insert.skillName, insert.requirementLabel].filter((v): v is string => !!v && v.trim().length >= 2).map(normalize);
  return filled.some((b) => terms.some((term) => normalize(b).includes(term))) ? 'DONE_UNSCORED' : 'TODO';
}

export const isDoneStatus = (status: TaskStatus) => status === 'SCORED' || status === 'DONE_UNSCORED';
