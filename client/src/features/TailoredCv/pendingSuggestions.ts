// Tác dụng: Hàm thuần cho "câu đề xuất" nằm ngay trong CV (MATCH-2 bước 2, kiểu Huntr / Jobscan): câu gợi ý theo JD
//   vừa áp dụng hiện trong khung nét đứt, sửa được tại chỗ, rồi Giữ (thành gạch đầu dòng thường) hoặc Bỏ (xoá câu).
//   Nhận diện câu đề xuất theo NỘI DUNG HIỆN TẠI: sửa trong khung thì cập nhật luôn nội dung đã lưu.
//   Bước 4: câu AI viết lại một câu có sẵn (`replaces`) thay đúng chỗ câu gốc; Bỏ thì trả lại câu gốc.
import type { TailoredCvDraft } from '../../types/intake';

/** Một câu đề xuất đang chờ duyệt. `text` là nội dung hiện tại của gạch đầu dòng đó trong CV. */
export interface PendingSuggestion {
  requirementId: string;
  actionType: string;
  text: string;
  /** Câu gốc mà câu đề xuất đã thay chỗ (MATCH-2 bước 4); Bỏ thì trả câu này lại. Không có = câu thêm mới. */
  replaces?: string;
}

export type EntryKind = 'experiences' | 'projects';

// Cùng biểu thức với server (`TailoredCvService` PLACEHOLDER): "[REDACTED]" là chỗ server che liên hệ, không phải ô trống.
const PLACEHOLDER = /\[(?!REDACTED\])[^[\]]{1,40}\]/;

export const hasPlaceholder = (text: string) => PLACEHOLDER.test(text);

const same = (a: string, b: string) => a.trim() === b.trim();

export interface SplitBullets {
  /** Gạch đầu dòng thường, hiện trong ô soạn chung. */
  normal: string[];
  /** Câu đề xuất, mỗi câu một khung riêng; `index` là vị trí trong `bullets`. */
  pending: { index: number; text: string; suggestion: PendingSuggestion }[];
}

/**
 * Tách gạch đầu dòng của một mục thành câu thường và câu đề xuất (so khớp nguyên văn, bỏ khoảng trắng đầu / cuối; mỗi
 * câu đề xuất chỉ nhận một dòng). Câu đề xuất bị xoá trắng khi đang gõ lại vẫn giữ khung (khớp với dòng trống).
 */
export function splitBullets(bullets: readonly string[], list: readonly PendingSuggestion[]): SplitBullets {
  const used = new Set<PendingSuggestion>();
  const result: SplitBullets = { normal: [], pending: [] };
  bullets.forEach((text, index) => {
    const suggestion = list.find((p) => !used.has(p) && same(p.text, text)) ?? null;
    if (suggestion) {
      used.add(suggestion);
      result.pending.push({ index, text, suggestion });
    } else result.normal.push(text);
  });
  return result;
}

/**
 * Người dùng sửa ô gạch đầu dòng thường: ghép lại với các câu đề xuất, GIỮ VỊ TRÍ của câu đề xuất (câu viết lại nằm đúng
 * chỗ câu gốc). Các ô câu thường lấp lần lượt bằng dòng mới; thiếu thì bỏ ô thừa; dòng mới dư chèn ngay sau dòng thường
 * cuối cùng (nên câu đề xuất thêm ở cuối mục vẫn ở cuối).
 */
export function mergeNormal(bullets: readonly string[], list: readonly PendingSuggestion[], normal: string[]): string[] {
  const pendingAt = new Map(splitBullets(bullets, list).pending.map((p) => [p.index, p.text]));
  const next = [...normal];
  const merged: string[] = [];
  let afterLastNormal = 0;
  bullets.forEach((_, index) => {
    const text = pendingAt.get(index);
    if (text !== undefined) merged.push(text);
    else if (next.length > 0) {
      merged.push(next.shift()!);
      afterLastNormal = merged.length;
    }
  });
  merged.splice(afterLastNormal, 0, ...next);
  return merged;
}

/**
 * Đưa một câu gợi ý vào bullets của mục: có `replaces` và câu gốc còn nguyên văn thì thay đúng chỗ (trả về câu gốc đã thay),
 * không thì thêm vào cuối.
 */
export function placeSuggestion(bullets: readonly string[], text: string, replaces?: string | null) {
  const at = replaces ? bullets.findIndex((b) => same(b, replaces)) : -1;
  if (at < 0) return { bullets: [...bullets, text], replaced: undefined };
  return { bullets: bullets.map((b, i) => (i === at ? text : b)), replaced: bullets[at].trim() };
}

/**
 * Áp dụng một câu gợi ý vào bản nháp: vào mục đích (mục không còn thì mục đầu cùng loại), thay câu gốc nếu có `replaces`,
 * không thì thêm cuối. Trả `replaced` = câu gốc đã bị thay (để Bỏ trả lại).
 */
export function applySuggestion(
  draft: TailoredCvDraft,
  target: { kind: 'EXPERIENCE' | 'PROJECT'; index: number },
  text: string,
  replaces?: string | null
): { draft: TailoredCvDraft; replaced?: string } {
  const kind: EntryKind = target.kind === 'PROJECT' ? 'projects' : 'experiences';
  const entries = draft[kind];
  if (entries.length === 0) return { draft };
  const index = entries[target.index] ? target.index : 0;
  const placed = placeSuggestion(entries[index].bullets, text, replaces);
  return {
    draft: { ...draft, [kind]: entries.map((e, i) => (i === index ? { ...e, bullets: placed.bullets } : e)) },
    replaced: placed.replaced,
  };
}

/** Thay nội dung gạch đầu dòng thứ `bulletIndex` của một mục. */
export function replaceBullet(draft: TailoredCvDraft, kind: EntryKind, entryIndex: number, bulletIndex: number, text: string) {
  return {
    ...draft,
    [kind]: draft[kind].map((entry, i) =>
      i === entryIndex ? { ...entry, bullets: entry.bullets.map((b, j) => (j === bulletIndex ? text : b)) } : entry
    ),
  };
}

/** Xoá gạch đầu dòng thứ `bulletIndex` của một mục. */
export function removeBullet(draft: TailoredCvDraft, kind: EntryKind, entryIndex: number, bulletIndex: number) {
  return {
    ...draft,
    [kind]: draft[kind].map((entry, i) =>
      i === entryIndex ? { ...entry, bullets: entry.bullets.filter((_, j) => j !== bulletIndex) } : entry
    ),
  };
}

/** Bỏ các câu đề xuất không còn trong bản nháp (mục bị xoá, hoặc người dùng đã xoá câu bằng tay). */
export function prunePending(list: readonly PendingSuggestion[], draft: TailoredCvDraft): PendingSuggestion[] {
  const lines = [...draft.experiences, ...draft.projects].flatMap((e) => e.bullets);
  return list.filter((p) => lines.some((line) => same(line, p.text)));
}

/** Số câu đề xuất còn chờ duyệt trong bản nháp. */
export const countPending = (list: readonly PendingSuggestion[], draft: TailoredCvDraft) =>
  [...draft.experiences, ...draft.projects].reduce((n, e) => n + splitBullets(e.bullets, list).pending.length, 0);
