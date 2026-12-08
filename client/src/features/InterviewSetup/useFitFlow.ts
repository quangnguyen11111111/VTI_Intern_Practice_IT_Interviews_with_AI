// Tác dụng: State machine của stepper JD → CV → Fit → mode; công tắc tắt báo cáo Fit (vẫn tính Fit
//   ngầm).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được dùng bởi: InterviewSetupForm (trang /setup) và các component steps/Step1..Step4.
 * Bước 1 JD: submitJdFile/submitJdText → intakeApi.createJobProfile (POST /intake/jd). Bước 2 CV: tương tự với /intake/cv.
 * confirm* → intakeApi.update* lưu chỉnh sửa. Bước 3: fitApi.create (POST /fit-assessments) rồi acknowledge.
 * Bước 4 (Step4ModeAndStart): chọn chế độ → interviewApi.setupInterview → chuyển sang /interview/:sessionId.
 * → Server tương ứng: mục 3.4, 3.5, 3.7 trong backend/docs/huong-dan-doc-code-theo-luong.md.
 */
import { useCallback, useEffect, useState } from 'react';
import { intakeApi } from '../../services/api/intakeApi';
import { fitApi } from '../../services/api/fitApi';
import { describeError } from '../../i18n/errorMessages';
import type {
  CandidateProfile,
  FitAssessment,
  ICandidateSkill,
  IJobRequirement,
  InterviewPracticeMode,
  JobRequirementProfile,
} from '../../types/intake';

export type FitFlowStep = 1 | 2 | 3 | 4;

const FIT_REPORT_PREF_KEY = 'interviewSetup.fitReportEnabled';

const readFitReportPreference = (): boolean => {
  try {
    return window.localStorage.getItem(FIT_REPORT_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
};

export const useFitFlow = () => {
  const [step, setStep] = useState<FitFlowStep>(1);
  // Nguoi dung chon co xem bao cao do phu hop CV-JD hay khong (nho lua chon lan truoc).
  // Tat: van tinh FitAssessment ngam (khong goi AI) de lam ngu canh cau hoi, nhung bo qua buoc 3.
  const [fitReportEnabled, setFitReportEnabledState] = useState<boolean>(readFitReportPreference);

  const setFitReportEnabled = useCallback((enabled: boolean) => {
    setFitReportEnabledState(enabled);
    try {
      window.localStorage.setItem(FIT_REPORT_PREF_KEY, String(enabled));
    } catch {
      // Khong luu duoc lua chon (private mode...) thi chi ap dung cho lan nay.
    }
  }, []);

  const [savedJobProfiles, setSavedJobProfiles] = useState<JobRequirementProfile[]>([]);
  const [savedCandidateProfiles, setSavedCandidateProfiles] = useState<CandidateProfile[]>([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(true);

  const [jobProfile, setJobProfile] = useState<JobRequirementProfile | null>(null);
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfile | null>(null);
  const [fitAssessment, setFitAssessment] = useState<FitAssessment | null>(null);
  const [mode, setMode] = useState<InterviewPracticeMode>('TARGET');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        setStep(fitReportEnabled ? 3 : 4);
        return assessment;
      }),
    [candidateProfile, jobProfile, fitReportEnabled, runSubmission]
  );

  const acknowledgeFitAssessment = useCallback(
    () =>
      runSubmission(async () => {
        if (!fitAssessment) return null;
        const updated = await fitApi.acknowledge(fitAssessment._id);
        setFitAssessment(updated);
        return updated;
      }),
    [fitAssessment, runSubmission]
  );

  return {
    step,
    setStep,
    fitReportEnabled,
    setFitReportEnabled,
    savedJobProfiles,
    savedCandidateProfiles,
    isLoadingSaved,
    jobProfile,
    candidateProfile,
    fitAssessment,
    setFitAssessment,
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
    acknowledgeFitAssessment,
  };
};

export type UseFitFlowReturn = ReturnType<typeof useFitFlow>;
