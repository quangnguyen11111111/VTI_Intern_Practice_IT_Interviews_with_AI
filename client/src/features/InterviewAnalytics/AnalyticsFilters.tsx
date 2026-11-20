// Tác dụng: Thanh lọc trang thống kê (vị trí, cấp độ, khoảng ngày).
import type { BaseEntity } from '../../services/api/interviewApi';
import type { AnalyticsFilters as AnalyticsFiltersType  } from './types';

interface Props {
  filters: AnalyticsFiltersType;
  roles: BaseEntity[];
  levels: BaseEntity[];
  technologies: BaseEntity[];
  onChange: (next: Partial<AnalyticsFiltersType>) => void;
}

export const AnalyticsFilters = ({
  filters,
  roles,
  levels,
  technologies,
  onChange
}: Props) => (
  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
    <label className="text-sm font-semibold text-fg-soft">
      Vai trò
      <select
        aria-label="Lọc theo vai trò"
        value={filters.role ?? ''}
        onChange={(e) =>
          onChange({ role: e.target.value || undefined })
        }
        className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
      >
        <option value="">Tất cả vai trò</option>
        {roles.map((item) => (
          <option key={item._id} value={item._id}>
            {item.name}
          </option>
        ))}
      </select>
    </label>

    <label className="text-sm font-semibold text-fg-soft">
      Cấp độ
      <select
        aria-label="Lọc theo cấp độ"
        value={filters.level ?? ''}
        onChange={(e) =>
          onChange({ level: e.target.value || undefined })
        }
        className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
      >
        <option value="">Tất cả cấp độ</option>
        {levels.map((item) => (
          <option key={item._id} value={item._id}>
            {item.name}
          </option>
        ))}
      </select>
    </label>

    <label className="text-sm font-semibold text-fg-soft">
      Công nghệ
      <select
        aria-label="Lọc theo công nghệ"
        value={filters.technology ?? ''}
        onChange={(e) =>
          onChange({ technology: e.target.value || undefined })
        }
        className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
      >
        <option value="">Tất cả công nghệ</option>
        {technologies.map((item) => (
          <option key={item._id} value={item._id}>
            {item.name}
          </option>
        ))}
      </select>
    </label>

    <label className="text-sm font-semibold text-fg-soft">
      Từ ngày
      <input
        aria-label="Ngày bắt đầu"
        type="date"
        value={filters.from ?? ''}
        onChange={(e) =>
          onChange({ from: e.target.value || undefined })
        }
        className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
      />
    </label>

    <label className="text-sm font-semibold text-fg-soft">
      Đến ngày
      <input
        aria-label="Ngày kết thúc"
        type="date"
        value={filters.to ?? ''}
        onChange={(e) =>
          onChange({ to: e.target.value || undefined })
        }
        className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-fg-soft outline-none transition focus:border-primary-400 focus:ring-4 focus:ring-primary-500/25"
      />
    </label>
  </div>
);
