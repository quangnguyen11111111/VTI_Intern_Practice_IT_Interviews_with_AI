// Tác dụng: State machine của stepper JD → CV → tính Fit, dùng chung cho trang /setup "Trải nghiệm phỏng vấn"
//   (JD → CV → chọn chế độ) và trang /fit "Đối chiếu CV & JD" (JD → CV → mở báo cáo /fit/:id).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: InterviewSetupForm (trang /setup), CvJdMatchForm (trang /fit) và steps/Step1..Step3.
 * Bước 1 JD: submitJdFile/submitJdText → intakeApi.createJobProfile (POST /intake/jd). Bước 2 CV: tương tự với /intake/cv.
 * confirm* → intakeApi.update* lưu chỉnh sửa. Xác nhận kỹ năng CV xong → computeFitAssessment: fitApi.create
 * (POST /fit-assessments, 0 token). /setup KHÔNG hiện báo cáo: Fit chỉ làm ngữ cảnh chọn câu hỏi + gợi ý chế độ;
 * /fit thấy fitAssessment thì chuyển sang trang báo cáo /fit/:id.
 * /setup?fit=<id> (nút "Luyện phỏng vấn" ở /fit/:id, MATCH-3): `initialFitId` → fitApi.getById rồi vào thẳng bước 3, dùng lại
 * đúng JD + CV vừa đối chiếu (không tải lại, không tốn lượt); không mở được → về bước 1 kèm thông báo.
 * Bước 3 của /setup (Step3ModeAndStart): chọn chế độ → interviewApi.setupInterview (skipFitReport) → /interview/:sessionId.
 * → Server tương ứng: mục 3.4, 3.5, 3.7 trong backend/docs/huong-dan-doc-code-theo-luong.md.
 */
import { useCallback, useEffect, useState } from 'react';
import { intakeApi } from '../../services/api/intakeApi';
import { fitApi } from '../../services/api/fitApi';
import { describeError } from '../../i18n/errorMessages';
import { translate } from '../../i18n/translate';
import { getLanguage } from '../../i18n/languageStore';
import type {
  CandidateProfile,
  FitAssessment,
  ICandidateSkill,
  IJobRequirement,
  InterviewPracticeMode,
  JobRequirementProfile,
} from '../../types/intake';

// 1 = JD, 2 = CV, 3 = đã tính xong Fit (/setup: chọn chế độ & bắt đầu; /fit: chuyển sang trang báo cáo).
export type FitFlowStep = 1 | 2 | 3;

export const useFitFlow = (initialFitId?: string | null) => {
  const [step, setStep] = useState<FitFlowStep>(1);

  const [savedJobProfiles, setSavedJobProfiles] = useState<JobRequirementProfile[]>([]);
  const [savedCandidateProfiles, setSavedCandidateProfiles] = useState<CandidateProfile[]>([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(true);

  const [jobProfile, setJobProfile] = useState<JobRequirementProfile | null>(null);
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfile | null>(null);
  const [fitAssessment, setFitAssessment] = useState<FitAssessment | null>(null);
  const [mode, setMode] = useState<InterviewPracticeMode>('TARGET');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(Boolean(initialFitId));

  useEffect(() => {
    if (!initialFitId) return;
    let cancelled = false;
    (async () => {
      try {
        const assessment = await fitApi.getById(initialFitId);
        if (cancelled) return;
        setFitAssessment(assessment);
        setMode(assessment.recommendedMode);
        setStep(3);
      } catch {
        if (!cancelled) setError(translate(getLanguage(), 'setup.error.restoreFit'));
      } finally {
        if (!cancelled) setIsRestoring(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialFitId]);

  useEffect(() => {
    (async () => {
      setIsLoadingSaved(true);
      try {
        const [jobProfiles, candidateProfiles] = await Promise.all([
          intakeApi.listJobProfiles(),
          intakeApi.listCandidateProfiles(),
        ]);
        setSavedJobProfiles(jobProfiles);
        setSavedCandidateProfiles(candidateProfiles);
      } catch {
        // Saved-document picker is a convenience; silently fall back to upload-only.
      } finally {
        setIsLoadingSaved(false);
      }
    })();
  }, []);

  const runSubmission = useCallback(async <T,>(task: () => Promise<T>): Promise<T | null> => {
    setIsSubmitting(true);
    setError(null);
    try {
      return await task();
    } catch (err) {
      setError(describeError(err, 'common.genericError'));
      return null;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const submitJdFile = useCallback(
    (file: File) =>
      runSubmission(async () => {
        const profile = await intakeApi.createJobProfile({ file });
        setJobProfile(profile);
        return profile;
      }),
    [runSubmission]
  );

  const submitJdText = useCallback(
    (text: string) =>
      runSubmission(async () => {
        const profile = await intakeApi.createJobProfile({ text });
        setJobProfile(profile);
        return profile;
      }),
    [runSubmission]
  );

  const selectSavedJobProfile = useCallback(
    (id: string) => {
      const found = savedJobProfiles.find((item) => item._id === id);
      if (found) setJobProfile(found);
    },
    [savedJobProfiles]
  );

  const confirmJdRequirements = useCallback(
    (requirements: IJobRequirement[]) =>
      runSubmission(async () => {
        if (!jobProfile) return null;
        const updated = await intakeApi.updateJobProfile(jobProfile._id, { requirements });
        setJobProfile(updated);
        setStep(2);
        return updated;
      }),
    [jobProfile, runSubmission]
  );

  const submitCvFile = useCallback(
    (file: File) =>
      runSubmission(async () => {
        const profile = await intakeApi.createCandidateProfile({ file });
        setCandidateProfile(profile);
        return profile;
      }),
    [runSubmission]
  );

  const submitCvText = useCallback(
    (text: string) =>
      runSubmission(async () => {
        const profile = await intakeApi.createCandidateProfile({ text });
        setCandidateProfile(profile);
        return profile;
      }),
    [runSubmission]
  );

  const selectSavedCandidateProfile = useCallback(
    (id: string) => {
      const found = savedCandidateProfiles.find((item) => item._id === id);
      if (found) setCandidateProfile(found);
    },
    [savedCandidateProfiles]
  );

  const confirmCvSkills = useCallback(
    (skills: ICandidateSkill[]) =>
      runSubmission(async () => {
        if (!candidateProfile) return null;
        const updated = await intakeApi.updateCandidateProfile(candidateProfile._id, { skills });
        setCandidateProfile(updated);
        return updated;
      }),
    [candidateProfile, runSubmission]
  );

  const computeFitAssessment = useCallback(
    () =>
      runSubmission(async () => {
        if (!jobProfile || !candidateProfile) return null;
        const assessment = await fitApi.create(candidateProfile._id, jobProfile._id);
        setFitAssessment(assessment);
        setMode(assessment.recommendedMode);
        setStep(3);
        return assessment;
      }),
    [candidateProfile, jobProfile, runSubmission]
  );

  return {
    step,
    setStep,
    savedJobProfiles,
    savedCandidateProfiles,
    isLoadingSaved,
    isRestoring,
    jobProfile,
    candidateProfile,
    fitAssessment,
    mode,
    setMode,
    isSubmitting,
    error,
    submitJdFile,
    submitJdText,
    selectSavedJobProfile,
    confirmJdRequirements,
    submitCvFile,
    submitCvText,
    selectSavedCandidateProfile,
    confirmCvSkills,
    computeFitAssessment,
  };
};

export type UseFitFlowReturn = ReturnType<typeof useFitFlow>;
