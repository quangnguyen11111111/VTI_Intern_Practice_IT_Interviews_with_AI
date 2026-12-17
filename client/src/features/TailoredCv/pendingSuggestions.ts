// Tác dụng: Hàm thuần cho "câu đề xuất" nằm ngay trong CV (MATCH-2 bước 2, kiểu Huntr / Jobscan): câu gợi ý theo JD
//   vừa áp dụng hiện trong khung nét đứt, sửa được tại chỗ, rồi Giữ (thành gạch đầu dòng thường) hoặc Bỏ (xoá câu).
//   Nhận diện câu đề xuất theo NỘI DUNG HIỆN TẠI: sửa trong khung thì cập nhật luôn nội dung đã lưu.
import type { TailoredCvDraft } from '../../types/intake';

/** Một câu đề xuất đang chờ duyệt. `text` là nội dung hiện tại của gạch đầu dòng đó trong CV. */
export interface PendingSuggestion {
  requirementId: string;
  actionType: string;
  text: string;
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
 * Người dùng sửa ô gạch đầu dòng thường: ghép lại với các câu đề xuất (giữ nguyên thứ tự của chúng, đặt sau câu thường).
 * Câu đề xuất do "Áp dụng" luôn được thêm vào cuối mục, nên trong thực tế thứ tự không đổi.
 */
export function mergeNormal(bullets: readonly string[], list: readonly PendingSuggestion[], normal: string[]): string[] {
  return [...normal, ...splitBullets(bullets, list).pending.map((p) => p.text)];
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
