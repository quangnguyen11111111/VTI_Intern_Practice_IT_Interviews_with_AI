// Tác dụng: Bước 3: xem báo cáo độ phù hợp CV ↔ JD.
import React, { useEffect } from 'react';
import { FitReportView } from '../../FitReport/FitReportView';
import type { UseFitFlowReturn } from '../useFitFlow';
import { useT } from '../../../i18n/translate';

interface Step3FitReportProps {
  flow: UseFitFlowReturn;
}

export const Step3FitReport: React.FC<Step3FitReportProps> = ({ flow }) => {
  const { fitAssessment, setFitAssessment, jobProfile, isSubmitting, error, computeFitAssessment, acknowledgeFitAssessment, setStep } =
    flow;
  const { t } = useT();

  useEffect(() => {
    if (!fitAssessment && !isSubmitting) {
      void computeFitAssessment();
    }
    // Only runs once when this step mounts with no assessment yet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!fitAssessment) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
        <p className="text-fg-muted font-medium mt-4">{t('setup.fit.comparing')}</p>
        {error && <p className="mt-4 text-red-600 font-medium">{error}</p>}
      </div>
    );
  }

  // Going to practice is what records that the report was read (the interview gate needs acknowledgedAt).
  const continueToPractice = async () => {
    if (fitAssessment.acknowledgedAt) {
      setStep(4);
      return;
    }
    const updated = await acknowledgeFitAssessment();
    if (updated) setStep(4);
  };

  return (
    <div className="space-y-4">
      {error && <div className="p-4 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium">{error}</div>}
      <FitReportView
        assessment={fitAssessment}
        jobProfile={jobProfile}
        onContinue={() => void continueToPractice()}
        continueLabel={t('setup.fit.continue')}
        isContinuing={isSubmitting}
        onAssessmentChange={setFitAssessment}
      />
    </div>
  );
};
