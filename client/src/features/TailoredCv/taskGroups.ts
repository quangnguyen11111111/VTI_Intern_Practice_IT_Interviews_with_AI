// Tác dụng: Hàm thuần chia gợi ý CV theo JD thành 3 tab việc (Cần xác nhận / Thêm vào CV / Nên học), xếp việc chưa
//   xong lên trước và đếm tiến độ cho thanh trên cùng trang soạn CV (MATCH-1 bước 2).
import type { ConfirmationAnswer, IGapAction, NecessityLevel, TailoredCvInsert } from '../../types/intake';

export type TaskTab = 'CONFIRM' | 'ADD' | 'LEARN';

/** Yêu cầu CV chưa có và người dùng chưa xác nhận có: chỉ đọc, kèm nút đổi ý. */
export interface LearnTask {
  requirementId: string;
  label: string;
  necessity: NecessityLevel;
  reasonCode: string;
}

export interface TaskGroups {
  confirm: TailoredCvInsert[];
  /** Việc chưa được tính điểm trước (điểm tăng lớn trước), việc đã tính điểm xuống cuối. */
  add: TailoredCvInsert[];
  learn: LearnTask[];
  /** Số việc "Thêm vào CV" đã được tính điểm. */
  doneCount: number;
  /** Số việc làm được trên trang này (xác nhận + thêm vào CV); "Nên học" không tính. */
  totalCount: number;
}

const NECESSITY_RANK: Record<NecessityLevel, number> = { MUST: 0, NICE: 1, PLUS: 2 };

export function buildTaskGroups(
  inserts: TailoredCvInsert[],
  appliedIds: string[],
  gapActions: IGapAction[],
  labelOf: (requirementId: string) => string
): TaskGroups {
  const applied = new Set(appliedIds);
  const confirm = inserts
    .filter((i) => i.actionType === 'CONFIRM')
    .sort((a, b) => NECESSITY_RANK[a.necessity] - NECESSITY_RANK[b.necessity] || b.estimatedGain - a.estimatedGain);
  const add = inserts
    .filter((i) => i.actionType !== 'CONFIRM')
    .sort(
      (a, b) =>
        Number(applied.has(a.requirementId)) - Number(applied.has(b.requirementId)) ||
        b.estimatedGain - a.estimatedGain ||
        NECESSITY_RANK[a.necessity] - NECESSITY_RANK[b.necessity]
    );

  // Một yêu cầu có việc sửa CV thì không nằm ở tab "Nên học" nữa.
  const fixable = new Set(inserts.map((i) => i.requirementId));
  const seen = new Set<string>();
  const learn: LearnTask[] = [];
  for (const a of gapActions) {
    if (a.type !== 'LEARN' || fixable.has(a.requirementId) || seen.has(a.requirementId)) continue;
    seen.add(a.requirementId);
    learn.push({ requirementId: a.requirementId, label: labelOf(a.requirementId), necessity: a.necessity, reasonCode: a.reasonCode });
  }
  learn.sort((a, b) => NECESSITY_RANK[a.necessity] - NECESSITY_RANK[b.necessity]);

  return {
    confirm,
    add,
    learn,
    doneCount: add.filter((i) => applied.has(i.requirementId)).length,
    totalCount: confirm.length + add.length,
  };
}

/** Tab mở sẵn: còn câu hỏi xác nhận thì mở tab đó trước (trả lời xong mới biết thêm gì vào CV). */
export const defaultTab = (groups: TaskGroups): TaskTab =>
  groups.confirm.length > 0 ? 'CONFIRM' : groups.add.length > 0 ? 'ADD' : 'LEARN';

/** Câu trả lời xác nhận người dùng đã chọn cho một yêu cầu (để hiện nút hoàn tác). */
export const confirmationOf = (gapActions: IGapAction[], requirementId: string): ConfirmationAnswer | null =>
  gapActions.find((a) => a.requirementId === requirementId && a.confirmation)?.confirmation ?? null;
