// Tác dụng: Hàm thuần dựng danh sách yêu cầu JD cho màn hình đối chiếu một trang (MATCH-2): mỗi yêu cầu một dòng, 3 màu
//   (xanh có / cam chưa thể hiện rõ / đỏ thiếu, + xám kỹ năng mềm) và đúng MỘT bước tiếp theo (hỏi có/chưa, gợi ý câu,
//   điền chỗ trống, chờ Giữ, đang lưu, nên học, xong). Điểm vẫn chỉ lấy từ server (`appliedRequirementIds`). FITJ-3: kèm
//   phán quyết của người phán AI (câu trích trong CV + lý do) nếu có.
import type {
  FitAssessment,
  FitBreakdownStatus,
  IGapAction,
  IRequirementJudgment,
  JobRequirementProfile,
  NecessityLevel,
  TailoredCvDraft,
  TailoredCvInsert,
} from '../../types/intake';
import { isDoneStatus, taskStatus } from '../TailoredCv/taskStatus';
import { hasPlaceholder } from '../TailoredCv/pendingSuggestions';

/** Màu của dòng: HAVE xanh, WEAK cam, MISSING đỏ, SOFT xám (kỹ năng mềm, không kiểm qua CV). */
export type RowColor = 'HAVE' | 'WEAK' | 'MISSING' | 'SOFT';

/** Việc người dùng làm tiếp với dòng này. */
export type RowStep =
  | 'ASK' // CV chưa nhắc: hỏi "bạn có chưa?"
  | 'SUGGEST' // có câu gợi ý để áp dụng vào CV
  | 'FILL' // câu đã áp dụng còn chỗ [...] chưa điền
  | 'REVIEW' // câu đề xuất đã nằm trong CV, chờ người dùng Giữ / Bỏ; chưa Giữ thì chưa tính điểm
  | 'CHECKING' // vừa áp dụng, đang lưu để server tính lại
  | 'MANUAL' // chưa thể hiện rõ nhưng không có câu gợi ý: tự viết rõ trong CV
  | 'LEARN' // chưa có: không thêm vào CV, luyện phỏng vấn
  | 'SOFT' // kỹ năng mềm: kiểm khi phỏng vấn
  | 'DONE'; // CV đã thể hiện

export interface RequirementRow {
  id: string;
  label: string;
  necessity: NecessityLevel;
  color: RowColor;
  step: RowStep;
  /** Việc của Fit cho yêu cầu này (lý do, vị trí trong CV, câu trả lời xác nhận); null nếu không có. */
  action: IGapAction | null;
  /** Câu gợi ý / câu hỏi xác nhận của trang soạn CV cho dòng này. */
  insert: TailoredCvInsert | null;
  /** Gợi ý phụ "bổ sung số liệu" (QUANTIFY) còn chưa làm, hiện kèm khi dòng đã xong hoặc đang gợi ý. */
  extra: TailoredCvInsert | null;
  /** Điểm tăng tối đa nếu làm bước này (0 nếu không đổi điểm). */
  gain: number;
  /** Server đã tính yêu cầu này là "đã sửa" trong bản CV đang soạn. */
  fixedHere: boolean;
  /** FITJ-3: người phán AI đánh giá yêu cầu này thế nào (câu trích trong CV gốc + lý do); null = tính bằng công thức. */
  judgment: IRequirementJudgment | null;
}

export interface RowInput {
  assessment: FitAssessment;
  jobProfile: JobRequirementProfile | null;
  inserts: TailoredCvInsert[];
  appliedIds: ReadonlySet<string>;
  draft: TailoredCvDraft;
  saving: boolean;
  insertedIds: ReadonlySet<string>;
}

export interface RowSummary {
  rows: RequirementRow[];
  /** Số yêu cầu CV đã thể hiện (xanh) / số yêu cầu kiểm được qua CV (không tính kỹ năng mềm). */
  doneCount: number;
  totalCount: number;
}

const BASE_COLOR: Record<FitBreakdownStatus, RowColor> = {
  MET: 'HAVE',
  PARTIAL: 'WEAK',
  WEAK_EVIDENCE: 'WEAK',
  MISSING: 'MISSING',
  UNVERIFIABLE: 'SOFT',
};
const STEP_RANK: Record<RowStep, number> = { ASK: 0, SUGGEST: 1, FILL: 1, REVIEW: 1, CHECKING: 1, MANUAL: 2, LEARN: 3, SOFT: 4, DONE: 5 };
const NECESSITY_RANK: Record<NecessityLevel, number> = { MUST: 0, NICE: 1, PLUS: 2 };
const ACTIONABLE: ReadonlySet<RowStep> = new Set(['ASK', 'SUGGEST', 'FILL', 'REVIEW', 'CHECKING', 'MANUAL']);

/** Dòng mở sẵn khi vào trang: dòng `?req=` nếu có, không thì dòng đầu tiên còn việc. */
export const defaultOpenId = (rows: RequirementRow[], requested?: string | null): string | null =>
  (requested && rows.some((r) => r.id === requested) ? requested : null) ?? rows.find((r) => ACTIONABLE.has(r.step))?.id ?? null;

const keyOf = (i: { requirementId: string; actionType: string }) => `${i.requirementId}:${i.actionType}`;

export function buildRequirementRows(input: RowInput): RowSummary {
  const { assessment, jobProfile, inserts, appliedIds, draft, saving, insertedIds } = input;
  const reqById = new Map((jobProfile?.requirements ?? []).map((r) => [r.id, r]));
  const judgmentById = new Map((assessment.requirementJudgments ?? []).map((j) => [j.requirementId, j]));
  const statusOf = (i: TailoredCvInsert) => taskStatus(i, { draft, appliedIds, saving, inserted: insertedIds.has(keyOf(i)) });
  // Câu của gợi ý này đang chờ duyệt trong CV (đừng mời áp dụng lần nữa).
  const pendingOf = (i: TailoredCvInsert) => draft.pending?.find((p) => keyOf(p) === keyOf(i)) ?? null;

  const rows: RequirementRow[] = assessment.breakdown.map((item) => {
    const id = item.requirementId;
    const mine = inserts.filter((i) => i.requirementId === id);
    const confirm = mine.find((i) => i.actionType === 'CONFIRM') ?? null;
    const fix = mine.find((i) => i.actionType === 'SURFACE' || i.actionType === 'RENAME') ?? null;
    const quantify = mine.find((i) => i.actionType === 'QUANTIFY') ?? null;
    const actions = (assessment.gapActions ?? []).filter((a) => a.requirementId === id);
    const action = actions.find((a) => a.type !== 'LEARN' && a.type !== 'QUANTIFY') ?? actions[0] ?? null;
    const requirement = reqById.get(id);
    const base = BASE_COLOR[item.status];
    const fixedHere = appliedIds.has(id);
    const extra = quantify && !pendingOf(quantify) && !isDoneStatus(statusOf(quantify)) ? quantify : null;

    let step: RowStep;
    let insert: TailoredCvInsert | null = null;
    if (fixedHere || base === 'HAVE') step = 'DONE';
    else if (confirm) [step, insert] = ['ASK', confirm];
    else if (fix) {
      const status = statusOf(fix);
      const waiting = pendingOf(fix);
      insert = fix;
      if (waiting) step = hasPlaceholder(waiting.text) ? 'FILL' : 'REVIEW';
      else step = isDoneStatus(status) ? 'DONE' : status === 'NEEDS_FILL' ? 'FILL' : status === 'CHECKING' ? 'CHECKING' : 'SUGGEST';
    } else if (actions.some((a) => a.type === 'LEARN')) step = 'LEARN';
    else if (base === 'SOFT') step = 'SOFT';
    else if (base === 'MISSING') step = 'LEARN';
    else step = 'MANUAL';

    return {
      id,
      label: requirement?.rawLabel ?? insert?.requirementLabel ?? quantify?.requirementLabel ?? id,
      necessity: requirement?.necessity ?? action?.necessity ?? 'NICE',
      color: step === 'DONE' ? 'HAVE' : base,
      step,
      action,
      insert,
      extra,
      gain: step === 'ASK' || step === 'SUGGEST' || step === 'REVIEW' ? (insert?.estimatedGain ?? 0) : 0,
      fixedHere,
      judgment: judgmentById.get(id) ?? null,
    };
  });

  rows.sort(
    (a, b) =>
      STEP_RANK[a.step] - STEP_RANK[b.step] ||
      NECESSITY_RANK[a.necessity] - NECESSITY_RANK[b.necessity] ||
      b.gain - a.gain
  );
  const checkable = rows.filter((r) => r.step !== 'SOFT');
  return { rows, doneCount: checkable.filter((r) => r.step === 'DONE').length, totalCount: checkable.length };
}
