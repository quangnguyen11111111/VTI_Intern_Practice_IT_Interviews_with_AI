// Tác dụng: Form "Trải nghiệm phỏng vấn" (/setup): stepper JD → CV → chọn chế độ & bắt đầu (không có báo cáo
//   độ phù hợp), hoặc tab thủ công. Đến từ "Luyện phỏng vấn" ở /fit/:id thì vào thẳng bước 3 với JD + CV đó.
import React, { useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { useInterviewSetup } from './useInterviewSetup';
import { useFitFlow } from './useFitFlow';
import { ManualSetupTab } from './components/ManualSetupTab';
import { StepIndicator } from './components/StepIndicator';
import { Step1UploadJd } from './steps/Step1UploadJd';
import { Step2UploadCv } from './steps/Step2UploadCv';
import { Step3ModeAndStart } from './steps/Step3ModeAndStart';
import { useT, type MessageKey } from '../../i18n/translate';

type TopLevelView = 'STEPPER' | 'MANUAL';

const STEP_TITLE_KEYS: MessageKey[] = ['setup.step.jd', 'setup.step.cv', 'setup.step.mode'];

interface InterviewSetupFormProps {
  /** Đánh giá CV ↔ JD mang từ /fit/:id sang (`/setup?fit=<id>`); không có = bắt đầu từ bước tải JD. */
  fitAssessmentId?: string | null;
  /** Người dùng muốn chọn JD / CV khác: trang bỏ `?fit=` để form bắt đầu lại từ bước 1. */
  onChangeDocuments?: () => void;
}

export const InterviewSetupForm: React.FC<InterviewSetupFormProps> = ({ fitAssessmentId, onChangeDocuments }) => {
  const [view, setView] = useState<TopLevelView>('STEPPER');
  const manualSetup = useInterviewSetup();
  const fitFlow = useFitFlow(fitAssessmentId);
  const { t } = useT();

  // Tên JD / CV để người dùng biết buổi phỏng vấn đang bám theo tài liệu nào.
  const carried = fitAssessmentId && fitFlow.step === 3 ? fitFlow.fitAssessment : null;
  // Nhãn mặc định khi tải file chỉ là "JD" / "CV" nên ưu tiên chức danh bóc tách được; không có thì ẩn dòng đó.
  const jd = fitFlow.savedJobProfiles.find((p) => p._id === carried?.jobProfileId);
  const cv = fitFlow.savedCandidateProfiles.find((p) => p._id === carried?.candidateProfileId);
  const carriedJd = jd?.interviewInsights?.jobTitle || (jd?.label !== 'JD' ? jd?.label : null);
  const carriedCv = cv?.interviewInsights?.currentTitle || (cv?.label !== 'CV' ? cv?.label : null);

  if (view === 'MANUAL') {
    const { manualForm, isLoading, isFetchingData, error, roles, levels, technologies, onSubmitManual } = manualSetup;
    return (
      <div className="max-w-3xl mx-auto p-8 sm:p-10 bg-surface/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-line relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-primary-200 to-transparent" />

        <button
          type="button"
          onClick={() => setView('STEPPER')}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 hover:text-primary-700"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          {t('setup.form.backToFlow')}
        </button>

        <div className="mb-10 text-center">
          <h2 className="text-3xl font-extrabold text-fg tracking-tight">{t('setup.form.manualTitle')}</h2>
          <p className="text-fg-muted mt-2 font-medium">{t('setup.form.manualSubtitle')}</p>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium">{error}</div>
        )}

        {isFetchingData ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
            <p className="text-fg-muted font-medium mt-4">{t('setup.form.loadingConfig')}</p>
          </div>
        ) : (
          <FormProvider {...manualForm}>
            <ManualSetupTab isLoading={isLoading} roles={roles} levels={levels} technologies={technologies} onSubmit={onSubmitManual} />
          </FormProvider>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-8 sm:p-10 bg-surface/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-line relative overflow-hidden">
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-primary-200 to-transparent" />

      <div className="mb-8 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-fg tracking-tight">{t('setup.form.flowTitle')}</h2>
          <p className="text-fg-muted mt-2 font-medium">{t('setup.form.flowSubtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => setView('MANUAL')}
          className="flex-shrink-0 text-sm font-semibold text-fg-muted hover:text-primary-600 underline underline-offset-2"
        >
          {t('setup.form.skipToManual')}
        </button>
      </div>

      <StepIndicator titles={STEP_TITLE_KEYS.map((key) => t(key))} current={fitFlow.step} />

      {fitFlow.isRestoring ? (
        <div className="flex flex-col items-center justify-center py-16" role="status">
          <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
          <p className="text-fg-muted font-medium mt-4">{t('setup.carried.loading')}</p>
        </div>
      ) : (
        <>
          {carried && (
            <div data-testid="carried-documents" className="mb-8 p-4 rounded-2xl border border-primary-400/30 bg-primary-500/10 text-sm text-fg-soft">
              <p className="font-semibold">{t('setup.carried.title')}</p>
              {carriedJd && <p className="mt-1 break-words">JD: {carriedJd}</p>}
              {carriedCv && <p className="break-words">CV: {carriedCv}</p>}
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-semibold text-primary-600">
                <button type="button" onClick={onChangeDocuments} className="hover:underline">
                  {t('setup.carried.change')}
                </button>
                <Link to={`/fit/${carried._id}`} className="hover:underline">
                  {t('setup.carried.back')}
                </Link>
              </div>
            </div>
          )}
          {fitFlow.step === 1 && <Step1UploadJd flow={fitFlow} />}
          {fitFlow.step === 2 && <Step2UploadCv flow={fitFlow} />}
          {fitFlow.step === 3 && <Step3ModeAndStart flow={fitFlow} />}
        </>
      )}
    </div>
  );
};
