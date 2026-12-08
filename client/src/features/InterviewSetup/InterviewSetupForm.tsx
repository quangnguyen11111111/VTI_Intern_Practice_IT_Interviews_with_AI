// Tác dụng: Form chuẩn bị phỏng vấn: chọn cách bắt đầu (từ JD/CV hoặc thủ công).
import React, { useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { useInterviewSetup } from './useInterviewSetup';
import { useFitFlow } from './useFitFlow';
import { ManualSetupTab } from './components/ManualSetupTab';
import { FitReportToggle } from './components/FitReportToggle';
import { Step1UploadJd } from './steps/Step1UploadJd';
import { Step2UploadCv } from './steps/Step2UploadCv';
import { Step3FitReport } from './steps/Step3FitReport';
import { Step4ModeAndStart } from './steps/Step4ModeAndStart';
import { useT, type MessageKey } from '../../i18n/translate';

type TopLevelView = 'STEPPER' | 'MANUAL';

const STEP_TITLE_KEYS: MessageKey[] = ['setup.step.jd', 'setup.step.cv', 'setup.step.fit', 'setup.step.mode'];

export const InterviewSetupForm: React.FC = () => {
  const [view, setView] = useState<TopLevelView>('STEPPER');
  const manualSetup = useInterviewSetup();
  const fitFlow = useFitFlow();
  const { t } = useT();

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

      <ol className="flex items-center mb-10">
        {STEP_TITLE_KEYS.map((titleKey, index) => {
          const stepNumber = index + 1;
          const isSkipped = stepNumber === 3 && !fitFlow.fitReportEnabled;
          const isActive = fitFlow.step === stepNumber;
          const isDone = fitFlow.step > stepNumber && !isSkipped;
          return (
            <li key={titleKey} className="flex-1 flex items-center">
              <div className="flex flex-col items-center gap-1.5 text-center">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold ${
                    isSkipped
                      ? 'border-2 border-dashed border-line-strong text-fg-subtle'
                      : isDone
                        ? 'bg-primary-600 text-white'
                        : isActive
                          ? 'bg-primary-500/15 text-primary-700 border-2 border-primary-600'
                          : 'bg-surface-3 text-fg-subtle'
                  }`}
                >
                  {isSkipped ? '–' : isDone ? '✓' : stepNumber}
                </div>
                <span className={`text-xs font-semibold ${isActive ? 'text-primary-700' : 'text-fg-subtle'} ${isSkipped ? 'line-through' : ''}`}>
                  {t(titleKey)}
                </span>
                {isSkipped && <span className="text-[10px] text-fg-subtle">{t('setup.step.skipped')}</span>}
              </div>
              {stepNumber < STEP_TITLE_KEYS.length && <div className={`flex-1 h-0.5 mx-2 ${fitFlow.step > stepNumber ? 'bg-primary-600' : 'bg-surface-3'}`} />}
            </li>
          );
        })}
      </ol>

      {fitFlow.step <= 2 && (
        <FitReportToggle
          enabled={fitFlow.fitReportEnabled}
          onChange={fitFlow.setFitReportEnabled}
          disabled={fitFlow.isSubmitting}
        />
      )}

      {fitFlow.step === 1 && <Step1UploadJd flow={fitFlow} />}
      {fitFlow.step === 2 && <Step2UploadCv flow={fitFlow} />}
      {fitFlow.step === 3 && <Step3FitReport flow={fitFlow} />}
      {fitFlow.step === 4 && <Step4ModeAndStart flow={fitFlow} />}
    </div>
  );
};
