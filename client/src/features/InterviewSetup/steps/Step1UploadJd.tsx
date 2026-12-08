// Tác dụng: Bước 1: tải JD.
import React from 'react';
import { DocumentDropzone } from '../../Intake/DocumentDropzone';
import { ExtractionReview } from '../../Intake/ExtractionReview';
import { ParseQualityBanner } from '../../Intake/ParseQualityBanner';
import { JdInsightsPanel, LexicalModeNotice } from '../../Intake/InterviewInsightsPanel';
import type { UseFitFlowReturn } from '../useFitFlow';
import { useT } from '../../../i18n/translate';

interface Step1UploadJdProps {
  flow: UseFitFlowReturn;
}

export const Step1UploadJd: React.FC<Step1UploadJdProps> = ({ flow }) => {
  const { jobProfile, savedJobProfiles, isSubmitting, error, submitJdFile, submitJdText, selectSavedJobProfile, confirmJdRequirements } = flow;
  const { t, tRich } = useT();

  if (jobProfile) {
    return (
      <div className="space-y-6">
        <div className="p-4 bg-primary-500/15 border border-primary-400/30 rounded-2xl text-sm text-primary-700">
          {tRich('setup.jd.extracted', { count: <strong>{jobProfile.requirements.length}</strong>, label: jobProfile.label })}{' '}
          {t('setup.jd.checkHint')}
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
      kind="JD"
      title={t('setup.jd.title')}
      description={t('setup.jd.description')}
      savedOptions={savedJobProfiles.map((item) => ({ id: item._id, label: item.label, updatedAt: item.updatedAt }))}
      isLoading={isSubmitting}
      error={error}
      onSubmitFile={submitJdFile}
      onSubmitText={submitJdText}
      onSelectSaved={selectSavedJobProfile}
    />
  );
};
