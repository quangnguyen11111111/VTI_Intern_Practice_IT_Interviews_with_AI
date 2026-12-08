// Tác dụng: Trang CV Hub: quản lý các CV, JD và CV theo JD đã lưu (route /cv).
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCvHub } from '../features/CvHub/useCvHub';
import { DocumentDropzone } from '../features/Intake/DocumentDropzone';
import { skillRefId, skillRefLabel } from '../types/intake';
import { useT } from '../i18n/translate';
import { localeOf } from '../i18n/languageStore';

const SEVERITY_DOT: Record<string, string> = {
  HIGH: 'bg-rose-500',
  MEDIUM: 'bg-amber-500',
  LOW: 'bg-forest-400',
};

export const CvHubPage: React.FC = () => {
  const { profiles, tailoredCvs, isLoading, isUploading, isDeleting, error, uploadFile, uploadText, remove } = useCvHub();
  const [isUploadOpen, setIsUploadOpen] = useState(profiles.length === 0);
  const { t, lang } = useT();

  const handleDelete = async (id: string, label: string) => {
    if (!window.confirm(t('cvHub.confirmDelete', { label }))) return;
    await remove(id);
  };

  return (
    <div className="w-full flex-grow py-8 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      <nav className="flex mb-6 text-sm font-medium text-fg-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-primary-600 transition-colors">
          {t('cvHub.home')}
        </Link>
        <span className="mx-2 text-fg-subtle">/</span>
        <span className="text-fg-soft font-semibold">{t('cvHub.title')}</span>
      </nav>

      <header className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">{t('cvHub.title')}</h1>
          <p className="mt-2 text-lg text-fg-muted">{t('cvHub.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => setIsUploadOpen((prev) => !prev)}
          className="flex-shrink-0 px-5 py-3 rounded-xl text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 shadow-lg shadow-forest-900/10 transition-all"
        >
          {isUploadOpen ? t('common.close') : t('cvHub.uploadNew')}
        </button>
      </header>

      {error && <div className="mb-6 p-4 bg-red-500/15 border border-red-400/40 rounded-2xl text-red-700 font-medium">{error}</div>}

      {isUploadOpen && (
        <div className="mb-8 p-6 sm:p-8 bg-surface/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-line">
          <DocumentDropzone
            kind="CV"
            title={t('cvHub.uploadTitle')}
            description={t('cvHub.uploadDescription')}
            savedOptions={[]}
            isLoading={isUploading}
            error={null}
            onSubmitFile={(file) => void uploadFile(file)}
            onSubmitText={(text) => void uploadText(text)}
            onSelectSaved={() => {}}
          />
        </div>
      )}

      {tailoredCvs.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-bold text-fg mb-3">{t('cvHub.tailoredTitle', { count: tailoredCvs.length })}</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {tailoredCvs.map((item) => (
              <li key={item.assessmentId}>
                <Link
                  to={`/fit/${item.assessmentId}/cv`}
                  className="block p-4 rounded-2xl border border-line bg-surface hover:border-primary-400/60 transition-colors"
                >
                  <p className="font-semibold text-fg truncate">{item.jobTitle}</p>
                  <p className="text-sm text-fg-subtle">
                    {t('cvHub.tailoredMeta', { score: item.score, date: new Date(item.updatedAt).toLocaleString(localeOf(lang)) })}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-primary-600">{t('cvHub.tailoredOpen')}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-16">
          <div className="w-12 h-12 rounded-full border-4 border-primary-400/30 border-t-primary-600 animate-spin" />
        </div>
      ) : profiles.length === 0 ? (
        <div className="text-center py-16 text-fg-subtle italic">{t('cvHub.empty')}</div>
      ) : (
        <div className="space-y-4">
          {profiles.map((profile) => {
            const severityCounts = profile.cvQuality.findings.reduce<Record<string, number>>((acc, finding) => {
              acc[finding.severity] = (acc[finding.severity] ?? 0) + 1;
              return acc;
            }, {});
            return (
              <div key={profile._id} className="p-6 bg-surface rounded-2xl border border-line shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold text-fg">{profile.label}</h3>
                    <p className="text-sm text-fg-subtle">{t('cvHub.updatedAt', { date: new Date(profile.updatedAt).toLocaleString(localeOf(lang)) })}</p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-right">
                      <p className="text-2xl font-extrabold text-primary-600">{profile.cvQuality.score}</p>
                      <p className="text-xs text-fg-subtle">{t('cvHub.qualityScore')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(profile._id, profile.label)}
                      disabled={isDeleting === profile._id}
                      className="p-2.5 rounded-xl text-rose-600 hover:bg-rose-500/15 transition-colors disabled:opacity-50"
                      title={t('cvHub.delete')}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {profile.skills.slice(0, 8).map((skill, index) => (
                    <span
                      key={`${skillRefId(skill.skillId) ?? index}`}
                      className="px-3 py-1 rounded-lg text-xs font-semibold bg-primary-500/15 text-primary-700 border border-primary-400/30"
                    >
                      {skillRefLabel(skill.skillId, t('intake.skillFallback'), lang)}
                    </span>
                  ))}
                  {profile.skills.length > 8 && (
                    <span className="px-3 py-1 rounded-lg text-xs font-semibold text-fg-subtle">
                      {t('cvHub.moreSkills', { count: profile.skills.length - 8 })}
                    </span>
                  )}
                </div>

                {profile.cvQuality.findings.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-line">
                    <p className="text-xs font-bold text-fg-muted uppercase tracking-wider mb-2">{t('cvHub.lintHistory')}</p>
                    <div className="flex items-center gap-4 text-sm text-fg-muted">
                      {Object.entries(severityCounts).map(([severity, count]) => (
                        <span key={severity} className="inline-flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${SEVERITY_DOT[severity]}`} />
                          {t('cvHub.findingCount', { count, severity })}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
