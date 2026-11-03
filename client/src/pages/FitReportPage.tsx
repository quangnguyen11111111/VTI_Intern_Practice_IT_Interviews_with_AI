import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useFitReport } from '../features/FitReport/useFitReport';
import { FitReportView } from '../features/FitReport/FitReportView';

export const FitReportPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { assessment, setAssessment, jobProfile, isLoading, isAcknowledging, error, acknowledge } = useFitReport(id);

  return (
    <div className="w-full flex-grow py-8 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      <nav className="flex mb-6 text-sm font-medium text-slate-500" aria-label="Breadcrumb">
        <ol className="inline-flex items-center space-x-1 md:space-x-3">
          <li className="inline-flex items-center">
            <Link to="/" className="hover:text-indigo-600 transition-colors">
              Trang chủ
            </Link>
          </li>
          <li className="flex items-center">
            <span className="mx-2 text-slate-300">/</span>
            <span className="text-slate-700 font-semibold">Báo cáo độ phù hợp</span>
          </li>
        </ol>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">Báo cáo độ phù hợp</h1>
        <p className="mt-2 text-lg text-slate-600">Cổng xác nhận trước khi vào phòng phỏng vấn theo JD + CV.</p>
      </header>

      <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50 p-6 sm:p-10">
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-12 h-12 rounded-full border-4 border-indigo-100 border-t-indigo-600 animate-spin" />
            <p className="text-slate-500 font-medium mt-4">Đang tải báo cáo...</p>
          </div>
        )}

        {!isLoading && error && (
          <div className="p-5 bg-red-50 border border-red-100 rounded-2xl text-red-600 font-medium text-center">{error}</div>
        )}

        {!isLoading && !error && assessment && (
          <FitReportView
            assessment={assessment}
            jobProfile={jobProfile}
            onAcknowledge={() => void acknowledge()}
            isAcknowledging={isAcknowledging}
            onAssessmentChange={setAssessment}
          />
        )}
      </div>
    </div>
  );
};
