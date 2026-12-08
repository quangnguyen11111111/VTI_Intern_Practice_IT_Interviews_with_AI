// Tác dụng: Trang thống kê kết quả phỏng vấn cá nhân (route /analytics).
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { interviewApi, type BaseEntity } from '../services/api/interviewApi';
import { AnalyticsFilters } from '../features/InterviewAnalytics/AnalyticsFilters';
import { AnalyticsChart } from '../features/InterviewAnalytics/AnalyticsChart';
import { useInterviewAnalytics } from '../features/InterviewAnalytics/useInterviewAnalytics';
import { DIMENSIONS, dimensionLabel } from '../features/InterviewResult/dimensions';
import { useT } from '../i18n/translate';

const averageLabel = (value: number | null) => value == null ? '—' : `${value.toFixed(2)} / 10`;

export const InterviewAnalyticsPage = () => {
  const { filters, data, isLoading, error, updateFilters, retry } = useInterviewAnalytics();
  const { t, lang } = useT();
  const [roles, setRoles] = useState<BaseEntity[]>([]);
  const [levels, setLevels] = useState<BaseEntity[]>([]);
  const [technologies, setTechnologies] = useState<BaseEntity[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      interviewApi.fetchRoles(),
      interviewApi.fetchLevels(),
      interviewApi.fetchTechnologies(),
    ]).then(([nextRoles, nextLevels, nextTechnologies]) => {
      if (cancelled) return;
      setRoles(nextRoles);
      setLevels(nextLevels);
      setTechnologies(nextTechnologies);
    });
    return () => { cancelled = true; };
  }, []);

  const dimensionScores = useMemo(() => new Map(data?.summary.dimensions.map((dimension) => [dimension.name, dimension.score]) ?? []), [data]);

  return (
    <div className="w-full flex-grow animate-fade-in-up">
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <nav className="flex mb-6 text-sm font-medium text-fg-muted" aria-label="Breadcrumb">
          <ol className="inline-flex items-center space-x-1 md:space-x-3">
            <li className="inline-flex items-center">
              <Link to="/" className="inline-flex items-center hover:text-primary-600 transition-colors">
                <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293.293a1 1 0 001.414-1.414l-7-7z" />
                </svg>
                {t('common.home')}
              </Link>
            </li>
            <li>
              <div className="flex items-center">
                <svg className="w-5 h-5 text-fg-subtle" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                </svg>
                <span className="ml-1 md:ml-2 text-fg-soft font-semibold">{t('analytics.breadcrumb')}</span>
              </div>
            </li>
          </ol>
        </nav>

        <header className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl flex items-center gap-3">
            <div className="p-2 bg-primary-500/15 rounded-xl">
              <svg className="w-7 h-7 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            {t('analytics.title')}
          </h1>
          <p className="mt-4 max-w-2xl text-fg-muted text-lg">{t('analytics.subtitle')}</p>
        </header>

        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-xl shadow-forest-900/10">
          <div className="border-b border-line p-6">
            <AnalyticsFilters filters={filters} roles={roles} levels={levels} technologies={technologies} onChange={updateFilters} />
          </div>

          <div className="p-6">
            {isLoading && (
              <div className="flex min-h-56 items-center justify-center rounded-2xl border border-line bg-surface-2" role="status" aria-live="polite">{t('analytics.loading')}</div>
            )}

            {!isLoading && error && (
              <div className="rounded-2xl border border-red-400/40 bg-red-500/15 px-5 py-5" role="alert">
                <p className="font-bold text-red-700">{t('analytics.loadFailed')}</p>
                <p className="mt-1 text-sm text-red-700">{error}</p>
                <button type="button" onClick={retry} className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700 focus:outline-none focus:ring-4 focus:ring-red-500/20">{t('common.retry')}</button>
              </div>
            )}

            {!isLoading && !error && data && data.series.length === 0 && (
              <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-2 px-6 text-center">
                <h2 className="text-lg font-bold text-fg">{t('analytics.emptyTitle')}</h2>
                <p className="mt-1 max-w-md text-sm text-fg-muted">{t('analytics.emptyHint')}</p>
              </div>
            )}

            {!isLoading && !error && data && data.series.length > 0 && (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <article className="rounded-2xl border border-line bg-surface-2 p-5"><p className="text-sm font-semibold text-fg-muted">{t('analytics.completed')}</p><p className="mt-2 text-3xl font-extrabold text-fg">{data.summary.totalCompleted}</p></article>
                  <article className="rounded-2xl border border-primary-400/30 bg-primary-500/15 p-5"><p className="text-sm font-semibold text-primary-700">{t('analytics.overall')}</p><p className="mt-2 text-3xl font-extrabold text-primary-700">{averageLabel(data.summary.averageOverallScore)}</p></article>
                  {DIMENSIONS.map((name) => (
                    <article key={name} className="rounded-2xl border border-line bg-surface p-5 shadow-sm"><p className="text-sm font-semibold text-fg-muted">{dimensionLabel(name, lang)}</p><p className="mt-2 text-2xl font-extrabold text-fg">{averageLabel(dimensionScores.get(name) ?? null)}</p></article>
                  ))}
                </div>

                <section className="mt-8" aria-labelledby="analytics-chart-title">
                  <div className="mb-4"><h2 id="analytics-chart-title" className="text-xl font-extrabold text-fg">{t('analytics.chartTitle')}</h2><p className="mt-1 text-sm text-fg-muted">{t('analytics.chartHint')}</p></div>
                  <div className="rounded-2xl border border-line bg-surface p-3 sm:p-5"><AnalyticsChart series={data.series} /></div>
                </section>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
