// Tác dụng: Hook dữ liệu của màn hình đối chiếu CV ↔ JD (/fit/:id, MATCH-2): tải song song bản nháp CV theo JD, báo
//   cáo Fit và hồ sơ JD; tự lưu bản nháp + tính lại điểm; xác nhận kỹ năng, AI viết lại (từng dòng, hoặc "Gợi ý sửa tất
//   cả" một lần gọi); câu đề xuất chờ Giữ / Bỏ và thông tin liên hệ (hai thứ này chỉ ở localStorage).
import { useCallback, useEffect, useRef, useState } from 'react';
import { fitApi } from '../../services/api/fitApi';
import { intakeApi } from '../../services/api/intakeApi';
import type {
  ConfirmationAnswer,
  CvContactInfo,
  FitAssessment,
  JobRequirementProfile,
  RewriteActionType,
  RewriteAllItem,
  RewriteAllSummary,
  TailoredCvDraft,
  TailoredCvInsert,
  TailoredCvProjection,
} from '../../types/intake';
import { EMPTY_CONTACT } from './draftOps';
import { prunePending, type PendingSuggestion } from './pendingSuggestions';
import { describeError } from '../../i18n/errorMessages';

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

const AUTOSAVE_MS = 1500;
const CONTACT_STORAGE_KEY = 'tailored-cv:contact';

function readContact(): CvContactInfo {
  try {
    const raw = window.localStorage.getItem(CONTACT_STORAGE_KEY);
    return raw ? { ...EMPTY_CONTACT, ...(JSON.parse(raw) as Partial<CvContactInfo>) } : EMPTY_CONTACT;
  } catch {
    return EMPTY_CONTACT;
  }
}

// Câu đề xuất chờ duyệt, theo từng báo cáo (MATCH-2 bước 2). Thay khoá cũ 'tailored-cv:added:' (chỉ để tô vàng).
const PENDING_STORAGE_PREFIX = 'tailored-cv:pending:';

const isPending = (v: unknown): v is PendingSuggestion =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as PendingSuggestion).requirementId === 'string' &&
  typeof (v as PendingSuggestion).actionType === 'string' &&
  typeof (v as PendingSuggestion).text === 'string' &&
  ['string', 'undefined'].includes(typeof (v as PendingSuggestion).replaces);

function readPending(assessmentId: string): PendingSuggestion[] {
  try {
    const raw = window.localStorage.getItem(PENDING_STORAGE_PREFIX + assessmentId);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isPending) : [];
  } catch {
    return [];
  }
}

/** Khoá của một câu gợi ý trong `insertedIds` (trùng `keyOf` của `requirementRows.ts`). */
const insertKey = (s: { requirementId: string; actionType: string }) => `${s.requirementId}:${s.actionType}`;

function writePending(assessmentId: string, list: PendingSuggestion[]) {
  try {
    window.localStorage.setItem(PENDING_STORAGE_PREFIX + assessmentId, JSON.stringify(list));
  } catch {
    // Storage may be unavailable (private mode); suggestions still work for this session.
  }
}

export const useTailoredCv =(assessmentId: string | undefined) => {
  const [draft, setDraftState] = useState<TailoredCvDraft | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [inserts, setInserts] = useState<TailoredCvInsert[]>([]);
  const [projection, setProjection] = useState<TailoredCvProjection | null>(null);
  const [insertedIds, setInsertedIds] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [busyRequirement, setBusyRequirement] = useState<string | null>(null);
  const [isSuggestingAll, setIsSuggestingAll] = useState(false);
  // Báo cáo Fit (trạng thái từng yêu cầu, gapActions, câu trả lời xác nhận) và hồ sơ JD (tên yêu cầu, công việc).
  const [assessment, setAssessment] = useState<FitAssessment | null>(null);
  const [jobProfile, setJobProfile] = useState<JobRequirementProfile | null>(null);
  // Contact details never leave the browser (privacy policy): localStorage only.
  const [contact, setContactState] = useState<CvContactInfo>(readContact);
  const [pending, setPendingState] = useState<PendingSuggestion[]>([]);

  const draftRef = useRef<TailoredCvDraft | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!assessmentId) return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      try {
        const [view, fit, jobProfiles] = await Promise.all([
          fitApi.getTailoredCv(assessmentId),
          fitApi.getById(assessmentId),
          intakeApi.listJobProfiles(),
        ]);
        if (cancelled) return;
        setAssessment(fit);
        setJobProfile(jobProfiles.find((p) => p._id === fit.jobProfileId) ?? null);
        draftRef.current = view.draft;
        setDraftState(view.draft);
        // Câu đề xuất không còn trong bản nháp (VD đã xoá ở máy khác) thì bỏ khỏi danh sách chờ duyệt.
        setPendingState(prunePending(readPending(assessmentId), view.draft));
        setJobTitle(view.jobTitle);
        setInserts(view.inserts);
        setProjection(view.projection);
        setSaveStatus(view.isSaved ? 'saved' : 'idle');
      } catch (err) {
        if (!cancelled) setError(describeError(err, 'cv.error.load'));
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [assessmentId]);

  const saveNow = useCallback(async () => {
    if (!assessmentId || !draftRef.current) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    const sent = draftRef.current;
    setSaveStatus('saving');
    try {
      const view = await fitApi.saveTailoredCv(assessmentId, sent);
      // Keep the local draft (the user may have typed meanwhile); take the server's scoring and inserts.
      setInserts(view.inserts);
      setProjection(view.projection);
      setSaveStatus(draftRef.current === sent ? 'saved' : 'dirty');
    } catch (err) {
      setSaveStatus('error');
      setError(describeError(err, 'cv.error.save'));
    }
  }, [assessmentId]);

  const setDraft = useCallback(
    (updater: (prev: TailoredCvDraft) => TailoredCvDraft) => {
      if (!draftRef.current) return;
      const next = updater(draftRef.current);
      draftRef.current = next;
      setDraftState(next);
      setSaveStatus('dirty');
      setError(null);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => void saveNow(), AUTOSAVE_MS);
    },
    [saveNow]
  );

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    []
  );

  const setPending = useCallback(
    (updater: (prev: PendingSuggestion[]) => PendingSuggestion[]) =>
      setPendingState((prev) => {
        const next = updater(prev);
        if (assessmentId) writePending(assessmentId, next);
        return next;
      }),
    [assessmentId]
  );

  /** Vừa áp dụng một câu gợi ý vào CV: thành câu đề xuất chờ Giữ / Bỏ. `replaces`: câu gốc nó đã thay chỗ (bước 4). */
  const markInserted = useCallback(
    (insert: TailoredCvInsert, text: string, replaces?: string) => {
      setInsertedIds((prev) => new Set(prev).add(insertKey(insert)));
      setPending((prev) => [
        ...prev,
        { requirementId: insert.requirementId, actionType: insert.actionType, text, ...(replaces ? { replaces } : {}) },
      ]);
    },
    [setPending]
  );

  /** Người dùng sửa câu đề xuất ngay trong khung: cập nhật nội dung để vẫn nhận ra câu đó. */
  const editPending = useCallback(
    (item: PendingSuggestion, text: string) => setPending((prev) => prev.map((p) => (p === item ? { ...p, text } : p))),
    [setPending]
  );

  /** Giữ: câu thành gạch đầu dòng bình thường (bỏ khỏi danh sách chờ duyệt, nội dung CV không đổi). */
  const keepPending = useCallback(
    (item: PendingSuggestion) => setPending((prev) => prev.filter((p) => p !== item)),
    [setPending]
  );

  /** Bỏ: bên gọi đã xoá câu khỏi bản nháp; ở đây bỏ khỏi danh sách và để dòng yêu cầu quay lại bước gợi ý. */
  const dropPending = useCallback(
    (item: PendingSuggestion) => {
      setPending((prev) => prev.filter((p) => p !== item));
      setInsertedIds((prev) => {
        const next = new Set(prev);
        next.delete(insertKey(item));
        return next;
      });
    },
    [setPending]
  );

  /** Trả lời xác nhận (HAVE / NOT_HAVE, cũng dùng để hoàn tác hay đổi ý), rồi lưu lại để server trả gợi ý + điểm mới. */
  const confirm = useCallback(
    async (requirementId: string, answer: ConfirmationAnswer) => {
      if (!assessmentId) return;
      setBusyRequirement(requirementId);
      try {
        setAssessment(await fitApi.confirmRequirement(assessmentId, requirementId, answer));
        await saveNow();
      } catch (err) {
        setError(describeError(err, 'cv.error.confirm'));
      } finally {
        setBusyRequirement(null);
      }
    },
    [assessmentId, saveNow]
  );

  /** Opt-in AI rewrite (one provider call); replaces the template bullet of that insert. `sourceText`: câu người dùng dán. */
  const aiRewrite = useCallback(
    async (insert: TailoredCvInsert, sourceText?: string) => {
      if (!assessmentId || insert.actionType === 'CONFIRM') return;
      setBusyRequirement(insert.requirementId);
      try {
        const suggestion = await fitApi.suggestRewrite(assessmentId, insert.requirementId, {
          actionType: insert.actionType as RewriteActionType,
          sourceText,
        });
        const best = suggestion.items[0];
        if (best) {
          setInserts((prev) =>
            prev.map((i) =>
              i.requirementId === insert.requirementId && i.actionType === insert.actionType
                ? { ...i, text: best.suggested, placeholders: best.placeholders }
                : i
            )
          );
        }
      } catch (err) {
        setError(describeError(err, 'cv.error.aiRewrite'));
      } finally {
        setBusyRequirement(null);
      }
    },
    [assessmentId]
  );

  /**
   * "✨ Gợi ý sửa tất cả" (MATCH-2 bước 4): lưu bản nháp (server viết lại dựa trên đúng nội dung đang thấy), gọi AI một
   * lần cho các câu gợi ý `items`, nhận lại danh sách câu gợi ý mới. Bên gọi đưa các câu vào CV thành câu đề xuất.
   */
  const suggestAll = useCallback(
    async (items: RewriteAllItem[]): Promise<{ inserts: TailoredCvInsert[]; summary: RewriteAllSummary } | null> => {
      if (!assessmentId || items.length === 0) return null;
      setIsSuggestingAll(true);
      setError(null);
      try {
        await saveNow();
        const result = await fitApi.suggestRewriteAll(assessmentId, items);
        setInserts(result.view.inserts);
        setProjection(result.view.projection);
        return { inserts: result.view.inserts, summary: result.summary };
      } catch (err) {
        setError(describeError(err, 'cv.error.suggestAll'));
        return null;
      } finally {
        setIsSuggestingAll(false);
      }
    },
    [assessmentId, saveNow]
  );

  const setContact = useCallback((next: CvContactInfo) => {
    setContactState(next);
    try {
      window.localStorage.setItem(CONTACT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage may be unavailable (private mode); the form still works for this session.
    }
  }, []);

  return {
    draft,
    setDraft,
    jobTitle,
    inserts,
    insertedIds,
    markInserted,
    pending,
    editPending,
    keepPending,
    dropPending,
    projection,
    isLoading,
    error,
    saveStatus,
    saveNow,
    busyRequirement,
    confirm,
    aiRewrite,
    suggestAll,
    isSuggestingAll,
    assessment,
    jobProfile,
    contact,
    setContact,
  };
};
