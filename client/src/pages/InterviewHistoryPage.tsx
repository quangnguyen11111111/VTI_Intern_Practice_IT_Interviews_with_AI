// Tác dụng: Trang lịch sử phỏng vấn (route /history).
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  interviewApi,
  type BaseEntity,
  type InterviewHistoryItem,
} from '../services/api/interviewApi';
import { HistoryFilters } from '../features/InterviewHistory/HistoryFilters';
import { HistoryTable } from '../features/InterviewHistory/HistoryTable';
import { useInterviewHistory } from '../features/InterviewHistory/useInterviewHistory';
import { isRetryableFailure } from '../features/InterviewHistory/types';
import { useT } from '../i18n/translate';

const catalogMap = (items: BaseEntity[]) =>
  new Map(items.map((item) => [item._id, item.name]));

export const InterviewHistoryPage = () => {
  const navigate = useNavigate();
  const { t, tRich } = useT();

  const {
    filters,
    result,
    isLoading,
    error,
    updateFilters,
    retry,
  } = useInterviewHistory();

  const [roles, setRoles] = useState<BaseEntity[]>([]);
  const [levels, setLevels] = useState<BaseEntity[]>([]);
  const [technologies, setTechnologies] = useState<BaseEntity[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      interviewApi.fetchRoles(),
      interviewApi.fetchLevels(),
      interviewApi.fetchTechnologies(),
    ])
      .then(([nextRoles, nextLevels, nextTechnologies]) => {
        if (cancelled) return;

        setRoles(nextRoles);
        setLevels(nextLevels);
        setTechnologies(nextTechnologies);
      })
      .finally(() => {
        if (!cancelled) {
          setCatalogLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const roleNames = useMemo(() => catalogMap(roles), [roles]);
  const levelNames = useMemo(() => catalogMap(levels), [levels]);
  const technologyNames = useMemo(
    () => catalogMap(technologies),
    [technologies],
  );

  const openItem = (item: InterviewHistoryItem) => {
    // C1: phien cham diem loi -> trang ket qua (diem so bo + nut cham lai).
    if (item.status === 'COMPLETED' || isRetryableFailure(item)) {
      navigate(`/interview/${item.sessionId}/result`);
      return;
    }

    if (item.status !== 'FAILED') {
      navigate(`/interview/${item.sessionId}`);
    }
  };

  const totalPages = result?.pagination.totalPages ?? 0;
  const page = result?.pagination.page ?? filters.page;
  const canPrevious = page > 1 && !isLoading;
  const canNext = page < totalPages && !isLoading;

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
                <span className="ml-1 md:ml-2 text-fg-soft font-semibold">{t('history.title')}</span>
              </div>
            </li>
          </ol>
        </nav>

        <header className="mb-8">
          <h1 className="text-3xl font-extrabold tracking-tight text-fg sm:text-4xl flex items-center gap-3">
            <div className="p-2 bg-primary-500/15 rounded-xl">
              <svg className="w-7 h-7 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            {t('history.title')}
          </h1>

          <p className="mt-4 max-w-2xl text-fg-muted text-lg">
            {t('history.subtitle')}
          </p>
        </header>

        <section className="overflow-hidden rounded-3xl border border-line bg-surface shadow-xl shadow-forest-900/10">
          <div className="border-b border-line p-6">
            <HistoryFilters
              filters={filters}
              roles={roles}
              levels={levels}
              technologies={technologies}
              onChange={updateFilters}
            />

            {catalogLoading && (
              <p
                className="mt-3 text-xs font-medium text-fg-muted"
                role="status"
              >
                {t('history.loadingCatalog')}
              </p>
            )}
          </div>

          <div className="p-6">
            {isLoading && (
              <div
                className="flex min-h-48 items-center justify-center rounded-2xl border border-line bg-surface-2"
                role="status"
                aria-live="polite"
              >
                {t('history.loading')}
              </div>
            )}

            {!isLoading && error && (
              <div
                className="rounded-2xl border border-red-400/40 bg-red-500/15 px-5 py-5"
                role="alert"
              >
                <p className="font-bold text-red-700">
                  {t('history.loadFailed')}
                </p>

                <p className="mt-1 text-sm text-red-700">{error}</p>

                <button
                  type="button"
                  onClick={retry}
                  className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700 focus:outline-none focus:ring-4 focus:ring-red-500/20"
                >
                  {t('common.retry')}
                </button>
              </div>
            )}

            {!isLoading &&
              !error &&
              result &&
              result.items.length === 0 && (
                <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface-2 px-6 text-center">
                  <h2 className="text-lg font-bold text-fg">
                    {t('history.emptyTitle')}
                  </h2>

                  <p className="mt-1 max-w-md text-sm text-fg-muted">
                    {t('history.emptyHint')}
                  </p>
                </div>
              )}

            {!isLoading &&
              !error &&
              result &&
              result.items.length > 0 && (
                <HistoryTable
                  items={result.items}
                  roleNames={roleNames}
                  levelNames={levelNames}
                  technologyNames={technologyNames}
                  onOpen={openItem}
                />
              )}
          </div>

          {!isLoading && !error && result && (
            <div className="flex flex-col gap-4 border-t border-line px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-medium text-fg-muted">
                {tRich('history.pageInfo', {
                  page: <span className="font-bold text-fg-soft">{page}</span>,
                  totalPages: <span className="font-bold text-fg-soft">{totalPages}</span>,
                  total: result.pagination.total,
                })}
              </p>

              <nav
                aria-label={t('history.pagination')}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  aria-label={t('history.previousPage')}
                  disabled={!canPrevious}
                  onClick={() => updateFilters({ page: page - 1 })}
                  className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-bold text-fg-soft transition hover:bg-surface-2 focus:outline-none focus:ring-4 focus:ring-primary-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t('common.previous')}
                </button>

                <span
                  aria-current="page"
                  className="flex h-10 min-w-10 items-center justify-center rounded-xl bg-primary-600 px-3 text-sm font-bold text-white"
                >
                  {page}
                </span>

                <button
                  type="button"
                  aria-label={t('history.nextPage')}
                  disabled={!canNext}
                  onClick={() => updateFilters({ page: page + 1 })}
                  className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-bold text-fg-soft transition hover:bg-surface-2 focus:outline-none focus:ring-4 focus:ring-primary-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {t('common.next')}
                </button>
              </nav>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};