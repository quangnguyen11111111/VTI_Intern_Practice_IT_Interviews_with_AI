// Tác dụng: Bước 2: tải CV.
import React, { useState } from 'react';
import { DocumentDropzone } from '../../Intake/DocumentDropzone';
import { ExtractionReview } from '../../Intake/ExtractionReview';
import { ParseQualityBanner } from '../../Intake/ParseQualityBanner';
import { CvInsightsPanel, LexicalModeNotice } from '../../Intake/InterviewInsightsPanel';
import { useAuthStore } from '../../../auth/authStore';
import { setCvConsent } from '../../../auth/apiClient';
import type { UseFitFlowReturn } from '../useFitFlow';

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
          Đã trích xuất <strong>{candidateProfile.skills.length}</strong> kỹ năng từ CV &ldquo;{candidateProfile.label}&rdquo;.
          Hãy xóa những kỹ năng AI nhận sai, hoặc sửa số năm/độ mạnh nếu cần.
        </div>
        <ParseQualityBanner parseQuality={candidateProfile.parseQuality} />
        {candidateProfile.interviewInsights ? (
          <CvInsightsPanel insights={candidateProfile.interviewInsights} totalYears={candidateProfile.totalYears} />
        ) : (
          candidateProfile.extractionMode === 'LEXICAL' && <LexicalModeNotice />
        )}
        <ExtractionReview kind="CV" profile={candidateProfile} onConfirm={handleConfirmSkills} isSaving={isSubmitting} />
      </div>
    );
  }

  return (
    <DocumentDropzone
      title="Bước 2 — Tải CV của bạn"
      description="Tải file PDF/DOCX, dán văn bản CV, hoặc chọn một CV bạn đã nộp trước đây."
      savedOptions={savedCandidateProfiles.map((item) => ({ id: item._id, label: item.label, updatedAt: item.updatedAt }))}
      isLoading={isSubmitting}
      error={error}
      onSubmitFile={submitCvFile}
      onSubmitText={submitCvText}
      onSelectSaved={selectSavedCandidateProfile}
      submitDisabled={!hasConsent}
      submitDisabledReason="Cần đồng ý xử lý dữ liệu CV ở trên trước khi tải lên."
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
            Tôi đồng ý cho hệ thống xử lý dữ liệu cá nhân trong CV (kỹ năng, kinh nghiệm, thông tin liên hệ đã được ẩn danh hóa) để
            tính độ phù hợp với JD. Bạn có thể thu hồi đồng ý này bất kỳ lúc nào trong trang{' '}
            <span className="font-semibold">Hồ sơ cá nhân</span>.
          </span>
        </label>
      }
    />
  );
};
