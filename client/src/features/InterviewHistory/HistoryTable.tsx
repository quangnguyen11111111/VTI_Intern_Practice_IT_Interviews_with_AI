// Tác dụng: Bảng danh sách các phiên phỏng vấn đã làm.
import type { InterviewHistoryItem, InterviewHistoryStatus } from '../../services/api/interviewApi';
import { isRetryableFailure } from './types';
import { useT, type MessageKey } from '../../i18n/translate';
import { localeOf, type Lang } from '../../i18n/languageStore';

interface Props {
  items: InterviewHistoryItem[];
  roleNames: Map<string, string>;
  levelNames: Map<string, string>;
  technologyNames: Map<string, string>;
  onOpen: (item: InterviewHistoryItem) => void;
}

const statusKey = (status: InterviewHistoryStatus): MessageKey => `status.${status}`;

const statusClasses: Record<InterviewHistoryStatus, string> = {
  PENDING: 'bg-surface-3 text-fg-soft',
  GENERATING: 'bg-primary-500/15 text-primary-700',
  IN_PROGRESS: 'bg-surface-3 text-fg-soft',
  EVALUATING: 'bg-amber-500/15 text-amber-700',
  COMPLETED: 'bg-emerald-500/15 text-emerald-700',
  FAILED: 'bg-red-500/15 text-red-700',
  ABANDONED: 'bg-surface-3 text-fg-subtle',
};

const displayName = (id: string | undefined, map: Map<string, string>, unknown: string) => id ? map.get(id) ?? unknown : '—';
const formatDate = (value: string, lang: Lang) => new Intl.DateTimeFormat(localeOf(lang), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export const HistoryTable = ({ items, roleNames, levelNames, technologyNames, onOpen }: Props) => {
  const { t, lang } = useT();
  const unknown = t('common.unknown');
  return (
    <div className="overflow-x-auto">
      <table className="min-w-[920px] w-full text-left">
        <caption className="sr-only">{t('history.table.caption')}</caption>
        <thead className="border-b border-line text-xs font-bold uppercase tracking-wide text-fg-muted">
          <tr>
            <th scope="col" className="px-4 py-4">{t('history.table.role')}</th>
            <th scope="col" className="px-4 py-4">{t('history.table.level')}</th>
            <th scope="col" className="px-4 py-4">{t('history.table.technologies')}</th>
            <th scope="col" className="px-4 py-4">{t('history.table.score')}</th>
            <th scope="col" className="px-4 py-4">{t('history.table.status')}</th>
            <th scope="col" className="px-4 py-4">{t('history.table.time')}</th>
            <th scope="col" className="px-4 py-4 text-right">{t('history.table.actions')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.map((item) => {
            // C1: phien FAILED do cham diem van mo duoc (xem cau tra loi + cham lai); FAILED do sinh cau hoi thi khong.
            const retryable = isRetryableFailure(item);
            // M2: phien dang lam -> "Tiep tuc" (cau tra loi da luu tren server); phien bo do -> khong mo lai duoc.
            const closed = (item.status === 'FAILED' && !retryable) || item.status === 'ABANDONED';
            const actionLabel = t(item.status === 'COMPLETED' ? 'history.action.viewResult' : retryable ? 'history.action.viewAndRetry' : closed ? 'history.action.unavailable' : item.status === 'IN_PROGRESS' ? 'history.action.continue' : 'history.action.open');
            const statusText = t(
              retryable
                ? 'history.status.notScored'
                : item.status === 'ABANDONED' && item.abandonReason === 'INACTIVE'
                  ? 'history.status.autoClosed'
                  : item.status === 'COMPLETED' && item.endedEarly
                    ? 'history.status.endedEarly'
                    : statusKey(item.status)
            );
            return (
              <tr key={item.sessionId} className="align-top transition hover:bg-surface-2">
                <td className="px-4 py-4 font-semibold text-fg">{displayName(item.role, roleNames, unknown)}</td>
                <td className="px-4 py-4 text-fg-soft">{displayName(item.level, levelNames, unknown)}</td>
                <td className="max-w-xs px-4 py-4 text-fg-soft">
                  <div className="flex flex-wrap gap-1.5">
                    {item.technologies.length ? item.technologies.map((id) => (
                      <span key={id} className="rounded-lg bg-surface-3 px-2 py-1 text-xs font-semibold text-fg-soft">{technologyNames.get(id) ?? unknown}</span>
                    )) : <span>—</span>}
                  </div>
                </td>
                <td className="px-4 py-4 font-bold text-fg">{item.score === null ? '—' : `${item.score.toFixed(1)}/10`}</td>
                <td className="px-4 py-4">
                  <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${statusClasses[item.status]}`}>
                    {statusText}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-sm text-fg-muted">{formatDate(item.createdAt, lang)}</td>
                <td className="px-4 py-4 text-right">
                  <button type="button" disabled={closed} onClick={() => onOpen(item)} className="rounded-xl border border-primary-400/30 bg-surface px-3 py-2 text-sm font-bold text-primary-700 transition hover:bg-primary-500/15 focus:outline-none focus:ring-4 focus:ring-primary-500/25 disabled:cursor-not-allowed disabled:border-line disabled:text-fg-subtle">
                    {actionLabel}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
