// Tác dụng: Hook tải / lưu bản nháp CV theo JD và tính lại điểm ước tính; tải kèm báo cáo Fit + tên yêu cầu JD
//   để có tab "Nên học" và nút hoàn tác xác nhận (MATCH-1 bước 2).
import { useCallback, useEffect, useRef, useState } from 'react';
import { fitApi } from '../../services/api/fitApi';
import { intakeApi } from '../../services/api/intakeApi';
import type {
  ConfirmationAnswer,
  CvContactInfo,
  FitAssessment,
  RewriteActionType,
  TailoredCvDraft,
  TailoredCvInsert,
  TailoredCvProjection,
} from '../../types/intake';
import { EMPTY_CONTACT } from './draftOps';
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

const ADDED_STORAGE_PREFIX = 'tailored-cv:added:';

function readAddedTexts(assessmentId: string): string[] {
  try {
    const raw = window.localStorage.getItem(ADDED_STORAGE_PREFIX + assessmentId);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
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
  // Báo cáo Fit (gapActions có LEARN + câu trả lời xác nhận) và tên yêu cầu JD; lỗi tải thì chỉ thiếu tab "Nên học".
  const [assessment, setAssessment] = useState<FitAssessment | null>(null);
  const [requirementLabels, setRequirementLabels] = useState<Record<string, string>>({});
  // Contact details never leave the browser (privacy policy): localStorage only.
  const [contact, setContactState] = useState<CvContactInfo>(readContact);

  const draftRef = useRef<TailoredCvDraft | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!assessmentId) return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      try {
        const [view, extra] = await Promise.all([
          fitApi.getTailoredCv(assessmentId),
          Promise.all([fitApi.getById(assessmentId), intakeApi.listJobProfiles()]).catch(() => null),
        ]);
        if (cancelled) return;
        if (extra) {
          const [fit, jobProfiles] = extra;
          setAssessment(fit);
          const job = jobProfiles.find((p) => p._id === fit.jobProfileId);
          setRequirementLabels(Object.fromEntries((job?.requirements ?? []).map((r) => [r.id, r.rawLabel])));
        }
        draftRef.current = view.draft;
        setDraftState(view.draft);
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

  // Cac cau da them tu goi y, luu tren trinh duyet theo tung bao cao de van to mau sau khi tai lai trang.
  const loadAdded = (id: string | undefined) => ({ id, texts: id ? readAddedTexts(id) : [] });
  const [added, setAdded] = useState(() => loadAdded(assessmentId));
  if (added.id !== assessmentId) setAdded(loadAdded(assessmentId));
  const addedTexts = added.texts;

  const markInserted = useCallback(
    (requirementId: string, text: string) => {
      setInsertedIds((prev) => new Set(prev).add(requirementId));
      setAdded((prev) => {
        if (prev.texts.includes(text)) return prev;
        const next = { id: prev.id, texts: [...prev.texts, text] };
        if (next.id) {
          try {
            window.localStorage.setItem(ADDED_STORAGE_PREFIX + next.id, JSON.stringify(next.texts));
          } catch {
            // Storage may be unavailable; highlighting still works for this session.
          }
        }
        return next;
      });
    },
    []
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
    addedTexts,
    projection,
    isLoading,
    error,
    saveStatus,
    saveNow,
    busyRequirement,
    confirm,
    aiRewrite,
    assessment,
    requirementLabels,
    contact,
    setContact,
  };
};
