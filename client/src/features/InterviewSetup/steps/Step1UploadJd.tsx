// Tác dụng: Bước 1: tải JD.
import React from 'react';
import { DocumentDropzone } from '../../Intake/DocumentDropzone';
import { ExtractionReview } from '../../Intake/ExtractionReview';
import { ParseQualityBanner } from '../../Intake/ParseQualityBanner';
import { JdInsightsPanel, LexicalModeNotice } from '../../Intake/InterviewInsightsPanel';
import type { UseFitFlowReturn } from '../useFitFlow';

interface Step1UploadJdProps {
  flow: UseFitFlowReturn;
}

export const Step1UploadJd: React.FC<Step1UploadJdProps> = ({ flow }) => {
  const { jobProfile, savedJobProfiles, isSubmitting, error, submitJdFile, submitJdText, selectSavedJobProfile, confirmJdRequirements } = flow;

  if (jobProfile) {
    return (
      <div className="space-y-6">
        <div className="p-4 bg-primary-500/15 border border-primary-400/30 rounded-2xl text-sm text-primary-700">
          Đã trích xuất <strong>{jobProfile.requirements.length}</strong> yêu cầu từ JD &ldquo;{jobProfile.label}&rdquo;.
          Hãy kiểm tra và sửa lại nếu AI đọc sai trước khi tính độ phù hợp.
        </div>
        <ParseQualityBanner parseQuality={jobProfile.parseQuality} />
        {jobProfile.interviewInsights ? (
          <JdInsightsPanel insights={jobProfile.interviewInsights} />
        ) : (
          jobProfile.extractionMode === 'LEXICAL' && <LexicalModeNotice />
        )}
        <ExtractionReview kind="JD" profile={jobProfile} onConfirm={confirmJdRequirements} isSaving={isSubmitting} />
      </div>
    );
  }

  return (
    <DocumentDropzone
      title="Bước 1 — Tải Job Description (JD)"
      description="Tải file PDF/DOCX, dán văn bản JD, hoặc chọn một JD bạn đã nộp trước đây."
      savedOptions={savedJobProfiles.map((item) => ({ id: item._id, label: item.label, updatedAt: item.updatedAt }))}
      isLoading={isSubmitting}
      error={error}
      onSubmitFile={submitJdFile}
      onSubmitText={submitJdText}
      onSelectSaved={selectSavedJobProfile}
    />
  );
};
