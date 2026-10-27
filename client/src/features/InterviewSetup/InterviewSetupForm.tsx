import React, { useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { useInterviewSetup } from './useInterviewSetup';
import { useFitFlow } from './useFitFlow';
import { ManualSetupTab } from './components/ManualSetupTab';
import { Step1UploadJd } from './steps/Step1UploadJd';
import { Step2UploadCv } from './steps/Step2UploadCv';
import { Step3FitReport } from './steps/Step3FitReport';
import { Step4ModeAndStart } from './steps/Step4ModeAndStart';

type TopLevelView = 'STEPPER' | 'MANUAL';

const STEP_TITLES = ['Tải JD', 'Tải CV', 'Báo cáo độ phù hợp', 'Chọn chế độ & bắt đầu'];

export const InterviewSetupForm: React.FC = () => {
  const [view, setView] = useState<TopLevelView>('STEPPER');
  const manualSetup = useInterviewSetup();
  const fitFlow = useFitFlow();

  if (view === 'MANUAL') {
    const { manualForm, isLoading, isFetchingData, error, roles, levels, technologies, onSubmitManual } = manualSetup;
    return (
      <div className="max-w-3xl mx-auto p-8 sm:p-10 bg-white/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50 relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-indigo-200 to-transparent" />

        <button
          type="button"
          onClick={() => setView('STEPPER')}
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Quay lại luồng Đối chiếu CV với JD
        </button>

        <div className="mb-10 text-center">
          <h2 className="text-3xl font-extrabold text-slate-800 tracking-tight">Tùy Chỉnh Thủ Công</h2>
          <p className="text-slate-500 mt-2 font-medium">Chọn chức danh, trình độ và công nghệ để bắt đầu ngay</p>
        </div>

        {error && (
          <div className="mb-8 p-4 bg-red-50/80 border border-red-100 rounded-2xl text-red-600 font-medium">{error}</div>
        )}

        {isFetchingData ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-12 h-12 rounded-full border-4 border-indigo-100 border-t-indigo-600 animate-spin" />
            <p className="text-slate-500 font-medium mt-4">Đang tải cấu hình hệ thống...</p>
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
    <div className="max-w-3xl mx-auto p-8 sm:p-10 bg-white/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50 relative overflow-hidden">
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-indigo-200 to-transparent" />

      <div className="mb-8 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-800 tracking-tight">Đối Chiếu CV Với JD</h2>
          <p className="text-slate-500 mt-2 font-medium">Tải JD và CV để biết bạn đang đứng ở đâu trước khi phỏng vấn</p>
        </div>
        <button
          type="button"
          onClick={() => setView('MANUAL')}
          className="flex-shrink-0 text-sm font-semibold text-slate-500 hover:text-indigo-600 underline underline-offset-2"
        >
          Bỏ qua, chọn thủ công
        </button>
      </div>

      <ol className="flex items-center mb-10">
        {STEP_TITLES.map((title, index) => {
          const stepNumber = index + 1;
          const isActive = fitFlow.step === stepNumber;
          const isDone = fitFlow.step > stepNumber;
          return (
            <li key={title} className="flex-1 flex items-center">
              <div className="flex flex-col items-center gap-1.5 text-center">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold ${
                    isDone ? 'bg-indigo-600 text-white' : isActive ? 'bg-indigo-100 text-indigo-700 border-2 border-indigo-600' : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {isDone ? '✓' : stepNumber}
                </div>
                <span className={`text-xs font-semibold ${isActive ? 'text-indigo-700' : 'text-slate-400'}`}>{title}</span>
              </div>
              {stepNumber < STEP_TITLES.length && <div className={`flex-1 h-0.5 mx-2 ${isDone ? 'bg-indigo-600' : 'bg-slate-100'}`} />}
            </li>
          );
        })}
      </ol>

      {fitFlow.step === 1 && <Step1UploadJd flow={fitFlow} />}
      {fitFlow.step === 2 && <Step2UploadCv flow={fitFlow} />}
      {fitFlow.step === 3 && <Step3FitReport flow={fitFlow} />}
      {fitFlow.step === 4 && <Step4ModeAndStart flow={fitFlow} />}
    </div>
  );
};
