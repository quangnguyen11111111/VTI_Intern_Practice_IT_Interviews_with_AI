// Tác dụng: Trang báo cáo độ phù hợp CV ↔ JD (route /fit/:id), bước cuối của "Đối chiếu CV & JD"; nút "Luyện phỏng
//   vấn" ghi nhận đã đọc báo cáo rồi chuyển sang /setup.
import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFitReport } from '../features/FitReport/useFitReport';
import { FitReportView } from '../features/FitReport/FitReportView';
import { useT } from '../i18n/translate';

export const FitReportPage: React.FC = () => {
  const { t } = useT();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { assessment, setAssessment, jobProfile, isLoading, isAcknowledging, error, acknowledge } = useFitReport(id);

  // Sang "Trải nghiệm phỏng vấn": ghi acknowledgedAt (người dùng đã đọc báo cáo) trước khi rời trang.
  const goPractice = async () => {
    if (!assessment?.acknowledgedAt) await acknowledge();
    navigate('/setup');
  };

  return (
    <div className="w-full flex-grow py-8 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      <nav className="flex mb-6 text-sm font-medium text-fg-muted" aria-label="Breadcrumb">
        <ol className="inline-flex items-center space-x-1 md:space-x-3">
          <li className="inline-flex items-center">
            <Link to="/" className="hover:text-primary-600 transition-colors">
              {t('fit.page.breadcrumbHome')}
            </Link>
          </li>
          <li className="flex items-center">
            <span className="mx-2 text-fg-subtle">/</span>
            <Link to="/fit" className="hover:text-primary-600 transition-colors">
              {t('match.page.title')}
            </Link>
          </li>
          <li className="flex items-center">
            <span className="mx-2 text-fg-subtle">/</span>
            <span className="text-fg-soft font-semibold">{t('fit.page.title')}</span>
          </li>
        </ol>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">{t('fit.page.title')}</h1>
        <p className="mt-2 text-lg text-fg-muted">{t('fit.page.subtitle')}</p>
      </header>

      <div className="bg-surface/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-line p-6 sm:p-10">
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
            <p className="text-fg-muted font-medium mt-4">{t('fit.page.loading')}</p>
          </div>
        )}

        {!isLoading && error && (
          <div className="p-5 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium text-center">{error}</div>
        )}

        {!isLoading && !error && assessment && (
          <FitReportView
            assessment={assessment}
            jobProfile={jobProfile}
            onContinue={() => void goPractice()}
            continueLabel={t('fit.page.practice')}
            isContinuing={isAcknowledging}
            onAssessmentChange={setAssessment}
          />
        )}
      </div>
    </div>
  );
};
