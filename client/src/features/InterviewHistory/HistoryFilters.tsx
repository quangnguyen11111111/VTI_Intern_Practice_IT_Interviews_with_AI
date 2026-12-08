// Tác dụng: Thanh lọc trang lịch sử phỏng vấn.
import type { BaseEntity, InterviewHistoryStatus } from '../../services/api/interviewApi';
import type { HistoryFilters as HistoryFilterState } from './types';
import { useT, type MessageKey } from '../../i18n/translate';

interface Props {
  filters: HistoryFilterState;
  roles: BaseEntity[];
  levels: BaseEntity[];
  technologies: BaseEntity[];
  onChange: (patch: Partial<HistoryFilterState>) => void;
}

const statuses: InterviewHistoryStatus[] = ['PENDING', 'GENERATING', 'IN_PROGRESS', 'EVALUATING', 'COMPLETED', 'FAILED', 'ABANDONED'];
const statusKey = (status: InterviewHistoryStatus): MessageKey => `status.${status}`;

const selectClass = 'w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg-soft outline-none transition focus:border-primary-500 focus:ring-4 focus:ring-primary-500/25';

export const HistoryFilters = ({ filters, roles, levels, technologies, onChange }: Props) => {
  const { t } = useT();
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div>
        <label htmlFor="history-role" className="mb-2 block text-sm font-semibold text-fg-soft">{t('history.filter.role')}</label>
        <select id="history-role" value={filters.role} onChange={(e) => onChange({ role: e.target.value })} className={selectClass}>
          <option value="">{t('history.filter.allRoles')}</option>
          {roles.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="history-level" className="mb-2 block text-sm font-semibold text-fg-soft">{t('history.filter.level')}</label>
        <select id="history-level" value={filters.level} onChange={(e) => onChange({ level: e.target.value })} className={selectClass}>
          <option value="">{t('history.filter.allLevels')}</option>
          {levels.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="history-technology" className="mb-2 block text-sm font-semibold text-fg-soft">{t('history.filter.technology')}</label>
        <select id="history-technology" value={filters.technology} onChange={(e) => onChange({ technology: e.target.value })} className={selectClass}>
          <option value="">{t('history.filter.allTechnologies')}</option>
          {technologies.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="history-status" className="mb-2 block text-sm font-semibold text-fg-soft">{t('history.filter.status')}</label>
        <select id="history-status" value={filters.status} onChange={(e) => onChange({ status: e.target.value as InterviewHistoryStatus | '' })} className={selectClass}>
          <option value="">{t('history.filter.allStatuses')}</option>
          {statuses.map((status) => <option key={status} value={status}>{t(statusKey(status))}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="history-from" className="mb-2 block text-sm font-semibold text-fg-soft">{t('history.filter.from')}</label>
        <input id="history-from" type="date" value={filters.from} onChange={(e) => onChange({ from: e.target.value })} className={selectClass} />
      </div>
      <div>
        <label htmlFor="history-to" className="mb-2 block text-sm font-semibold text-fg-soft">{t('history.filter.to')}</label>
        <input id="history-to" type="date" value={filters.to} onChange={(e) => onChange({ to: e.target.value })} className={selectClass} />
      </div>
      <div>
        <label htmlFor="history-sort" className="mb-2 block text-sm font-semibold text-fg-soft">{t('history.filter.sort')}</label>
        <select id="history-sort" value={filters.sort} onChange={(e) => onChange({ sort: e.target.value as HistoryFilterState['sort'] })} className={selectClass}>
          <option value="newest">{t('history.filter.newest')}</option>
          <option value="oldest">{t('history.filter.oldest')}</option>
        </select>
      </div>
      <div>
        <label htmlFor="history-limit" className="mb-2 block text-sm font-semibold text-fg-soft">{t('history.filter.limit')}</label>
        <select id="history-limit" value={filters.limit} onChange={(e) => onChange({ limit: Number(e.target.value) })} className={selectClass}>
          {[10, 20, 50, 100].map((value) => <option key={value} value={value}>{t('history.filter.limitOption', { count: value })}</option>)}
        </select>
      </div>
    </div>
  );
};
