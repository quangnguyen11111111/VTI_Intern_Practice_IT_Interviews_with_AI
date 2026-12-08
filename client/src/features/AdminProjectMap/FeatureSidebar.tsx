// Tác dụng: Cột trái của trang sơ đồ: ô tìm kiếm (tên bước, file, hàm, endpoint) và danh sách chức năng
//   chia theo nhóm Người dùng / Phỏng vấn / Quản trị / Hệ thống.
import { fileBaseName, type SearchHit } from './treeUtils';
import { FEATURE_GROUP_LABEL_KEY, FEATURE_GROUP_ORDER, type ProjectMapFeature } from './types';
import { useT } from '../../i18n/translate';

interface FeatureSidebarProps {
  features: ProjectMapFeature[];
  selectedFeatureId: string;
  query: string;
  hits: SearchHit[];
  onQueryChange: (value: string) => void;
  onSelectFeature: (featureId: string) => void;
  onSelectHit: (hit: SearchHit) => void;
}

export const FeatureSidebar = ({
  features,
  selectedFeatureId,
  query,
  hits,
  onQueryChange,
  onSelectFeature,
  onSelectHit
}: FeatureSidebarProps) => {
  const { t } = useT();
  return (
    <aside className="flex flex-col gap-3 rounded-lg border border-neutral-200 bg-white p-4 max-h-80 lg:max-h-[calc(70vh+4.5rem)] xl:h-full xl:max-h-none xl:min-h-0">
      <label className="block">
        <span className="sr-only">{t('projectMap.searchLabel')}</span>
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={t('projectMap.searchPlaceholder')}
          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 outline-none transition-colors duration-200 focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
        />
      </label>

      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
        {query.trim() ? (
          <SearchResults hits={hits} onSelectHit={onSelectHit} />
        ) : (
          FEATURE_GROUP_ORDER.map((group) => {
            const items = features.filter((feature) => feature.group === group);
            if (items.length === 0) return null;
            return (
              <section key={group} className="mb-3">
                <h2 className="mb-1 px-2 text-xs font-bold uppercase tracking-wide text-neutral-500">{t(FEATURE_GROUP_LABEL_KEY[group])}</h2>
                <ul className="space-y-0.5">
                  {items.map((feature) => {
                    const active = feature.id === selectedFeatureId;
                    return (
                      <li key={feature.id}>
                        <button
                          type="button"
                          onClick={() => onSelectFeature(feature.id)}
                          aria-current={active ? 'true' : undefined}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors duration-200 ${
                            active ? 'bg-neutral-900 font-semibold text-white' : 'text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          <span className="truncate">{feature.title}</span>
                          <span className="shrink-0 text-xs text-neutral-400">{feature.nodeCount}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </aside>
  );
};

const SearchResults = ({ hits, onSelectHit }: { hits: SearchHit[]; onSelectHit: (hit: SearchHit) => void }) => {
  const { t } = useT();
  if (hits.length === 0) {
    return <p className="px-2 py-4 text-sm text-neutral-500">{t('projectMap.noHits')}</p>;
  }
  return (
    <ul className="space-y-1" aria-label={t('projectMap.searchResults')}>
      {hits.map((hit) => (
        <li key={`${hit.featureId}:${hit.node.id}`}>
          <button
            type="button"
            onClick={() => onSelectHit(hit)}
            className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-neutral-50"
          >
            <span className="block truncate text-sm font-semibold text-neutral-900">{hit.node.title}</span>
            <span className="block truncate text-xs text-neutral-500">
              {hit.featureTitle}
              {hit.node.file ? ` · ${fileBaseName(hit.node.file)}` : ''}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
};
