// Tác dụng: Trang "Đối chiếu CV & JD" (route /fit): tải JD + CV rồi mở màn hình đối chiếu & sửa CV; cuối trang là các bản
//   CV theo JD đã soạn.
import React from 'react';
import { Link } from 'react-router-dom';
import { CvJdMatchForm } from '../features/CvJdMatch/CvJdMatchForm';
import { TailoredCvList } from '../features/CvJdMatch/TailoredCvList';
import { useT } from '../i18n/translate';

export const CvJdMatchPage: React.FC = () => {
  const { t } = useT();
  return (
    <div className="w-full flex-grow py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <nav className="flex mb-6 text-sm font-medium text-fg-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-primary-600 transition-colors">
          {t('match.page.home')}
        </Link>
        <span className="mx-2 text-fg-subtle">/</span>
        <span className="text-fg-soft font-semibold">{t('match.page.title')}</span>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">{t('match.page.title')}</h1>
        <p className="mt-2 text-lg text-fg-muted">{t('match.page.subtitle')}</p>
      </header>

      <div className="animate-fade-in-up">
        <CvJdMatchForm />
      </div>

      <TailoredCvList />
    </div>
  );
};
