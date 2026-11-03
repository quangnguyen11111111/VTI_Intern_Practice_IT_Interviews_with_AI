import React, { useEffect } from 'react';
import { FitReportView } from '../../FitReport/FitReportView';
import type { UseFitFlowReturn } from '../useFitFlow';

interface Step3FitReportProps {
  flow: UseFitFlowReturn;
}

export const Step3FitReport: React.FC<Step3FitReportProps> = ({ flow }) => {
  const { fitAssessment, setFitAssessment, jobProfile, isSubmitting, error, computeFitAssessment, acknowledgeFitAssessment, setStep } =
    flow;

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
        <div className="w-12 h-12 rounded-full border-4 border-indigo-100 border-t-indigo-600 animate-spin" />
        <p className="text-slate-500 font-medium mt-4">Đang đối chiếu CV với JD...</p>
        {error && <p className="mt-4 text-red-500 font-medium">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <FitReportView
        assessment={fitAssessment}
        jobProfile={jobProfile}
        onAcknowledge={() => void acknowledgeFitAssessment()}
        isAcknowledging={isSubmitting}
        onAssessmentChange={setFitAssessment}
      />

      <button
        type="button"
        disabled={!fitAssessment.acknowledgedAt}
        onClick={() => setStep(4)}
        className={`w-full px-6 py-3.5 rounded-2xl text-base font-bold text-white transition-all ${
          !fitAssessment.acknowledgedAt ? 'bg-slate-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20'
        }`}
      >
        Tiếp theo — chọn chế độ luyện tập
      </button>
    </div>
  );
};
