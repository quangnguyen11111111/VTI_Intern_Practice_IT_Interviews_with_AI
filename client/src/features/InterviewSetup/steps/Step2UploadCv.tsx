// Tác dụng: Bước 2: tải CV, xác nhận kỹ năng rồi tính độ phù hợp (dùng chung cho /setup và /fit).
import React, { useState } from 'react';
import { DocumentDropzone } from '../../Intake/DocumentDropzone';
import { ExtractionReview } from '../../Intake/ExtractionReview';
import { ParseQualityBanner } from '../../Intake/ParseQualityBanner';
import { CvInsightsPanel, LexicalModeNotice } from '../../Intake/InterviewInsightsPanel';
import { useAuthStore } from '../../../auth/authStore';
import { setCvConsent } from '../../../auth/apiClient';
import type { UseFitFlowReturn } from '../useFitFlow';
import { useT } from '../../../i18n/translate';

interface Step2UploadCvProps {
  flow: UseFitFlowReturn;
}

export const Step2UploadCv: React.FC<Step2UploadCvProps> = ({ flow }) => {
  const {
    candidateProfile,
    savedCandidateProfiles,
    isSubmitting,
    error,
    submitCvFile,
    submitCvText,
    selectSavedCandidateProfile,
    confirmCvSkills,
    computeFitAssessment,
  } = flow;

  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [isGrantingConsent, setIsGrantingConsent] = useState(false);
  const { t, tRich } = useT();
  const hasConsent = Boolean(user?.cvConsentAt);

  const handleGrantConsent = async () => {
    setIsGrantingConsent(true);
    try {
      const updated = await setCvConsent(true);
      setUser(updated);
    } finally {
      setIsGrantingConsent(false);
    }
  };

  const handleConfirmSkills = async (skills: Parameters<typeof confirmCvSkills>[0]) => {
    const updated = await confirmCvSkills(skills);
    if (updated) await computeFitAssessment();
  };

  if (candidateProfile) {
    return (
      <div className="space-y-6">
        <div className="p-4 bg-primary-500/15 border border-primary-400/30 rounded-2xl text-sm text-primary-700">
          {tRich('setup.cv.extracted', { count: <strong>{candidateProfile.skills.length}</strong>, label: candidateProfile.label })}{' '}
          {t('setup.cv.checkHint')}
        </div>
        <ParseQualityBanner parseQuality={candidateProfile.parseQuality} />
        {candidateProfile.interviewInsights ? (
          <CvInsightsPanel insights={candidateProfile.interviewInsights} totalYears={candidateProfile.totalYears} />
        ) : (
          candidateProfile.extractionMode === 'LEXICAL' && <LexicalModeNotice />
        )}
        {/* Loi luu ky nang / tinh Fit (truoc day hien o buoc bao cao, nay hien ngay tai buoc nay). */}
        {error && <div className="p-4 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium">{error}</div>}
        <ExtractionReview kind="CV" profile={candidateProfile} onConfirm={handleConfirmSkills} isSaving={isSubmitting} />
      </div>
    );
  }

  return (
    <DocumentDropzone
      kind="CV"
      title={t('setup.cv.title')}
      description={t('setup.cv.description')}
      savedOptions={savedCandidateProfiles.map((item) => ({ id: item._id, label: item.label, updatedAt: item.updatedAt }))}
      isLoading={isSubmitting}
      error={error}
      onSubmitFile={submitCvFile}
      onSubmitText={submitCvText}
      onSelectSaved={selectSavedCandidateProfile}
      submitDisabled={!hasConsent}
      submitDisabledReason={t('setup.cv.consentRequired')}
      extraNotice={
        <label className="flex items-start gap-3 p-4 rounded-2xl border-2 border-line bg-surface-2/60 cursor-pointer">
          <input
            type="checkbox"
            checked={hasConsent}
            disabled={hasConsent || isGrantingConsent}
            onChange={() => void handleGrantConsent()}
            className="mt-1 h-4 w-4 rounded border-line-strong text-primary-600 focus:ring-primary-500"
          />
          <span className="text-sm text-fg-muted">
            {/* PRIVACY-1: link mo tab moi de khong mat buoc dang lam; bam link khong tick o dong y. */}
            {tRich('setup.cv.consent', {
              policy: (
                <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-primary-600 hover:underline">
                  {t('privacy.link')}
                </a>
              ),
              profile: <span className="font-semibold">{t('setup.cv.profilePage')}</span>,
            })}
          </span>
        </label>
      }
    />
  );
};
