// Tác dụng: Trang admin "Sơ đồ luồng chức năng" (route /admin/project-map): chọn chức năng, xem luồng
//   dạng mind-map, bấm ô để mở rộng nhánh và mở popup chi tiết (file / hàm / tác dụng) kéo thả được;
//   bấm lại ô đó hoặc nút × để đóng, bấm ô khác thì popup chuyển sang ô mới. Tìm kiếm toàn dự án.
//   Chức năng và ô đang xem được lưu trên URL (?f=<chức năng>&n=<ô>) để chia sẻ link. Trang hiển thị
//   toàn màn hình (không Header/Footer), giao diện đen - trắng; cột danh sách thu gọn / mở lại được
//   (có hiệu ứng, nhớ lựa chọn trên trình duyệt).
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { DetailPopup, type PopupPosition } from '../features/AdminProjectMap/DetailPopup';
import { FeatureSidebar } from '../features/AdminProjectMap/FeatureSidebar';
import { LAYER_STYLES } from '../features/AdminProjectMap/layerStyles';
import { MindMapCanvas, type FocusRequest } from '../features/AdminProjectMap/MindMapCanvas';
import { NodeDetailPanel } from '../features/AdminProjectMap/NodeDetailPanel';
import {
  collectExpandableIds,
  findPath,
  searchNodes,
  toRootNode,
  type SearchHit
} from '../features/AdminProjectMap/treeUtils';
import type { FlowLayer } from '../features/AdminProjectMap/types';
import { useProjectMap } from '../features/AdminProjectMap/useProjectMap';
import { useT } from '../i18n/translate';

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 1.5;
const ZOOM_STEP = 0.1;
const PANELS_STORAGE_KEY = 'admin-project-map:panels';

interface PanelVisibility {
  sidebar: boolean;
}

// localStorage chỉ để nhớ tiện lợi cho từng người xem; lỗi (chế độ riêng tư…) thì dùng mặc định.
// Giá trị cũ còn khoá `detail` (cột chi tiết trước đây) thì bỏ qua.
const readPanels = (): PanelVisibility => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PANELS_STORAGE_KEY) ?? 'null') as Partial<PanelVisibility> | null;
    return { sidebar: saved?.sidebar !== false };
  } catch {
    return { sidebar: true };
  }
};

const savePanels = (value: PanelVisibility) => {
  try {
    window.localStorage.setItem(PANELS_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // bỏ qua: chỉ mất phần "nhớ lựa chọn"
  }
};

/** Cột bên đang thu gọn: ẩn khỏi trình đọc màn hình, không bấm / tab tới được. */
const hiddenPanelProps = (open: boolean) => (open ? {} : { 'aria-hidden': true, inert: true });

export const AdminProjectMapPage = () => {
  const { t } = useT();
  const { map, isLoading, error, reload } = useProjectMap();
  const [searchParams, setSearchParams] = useSearchParams();
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [zoom, setZoom] = useState(1);
  const [query, setQuery] = useState('');
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const [showLegend, setShowLegend] = useState(false);
  const [panels, setPanels] = useState<PanelVisibility>(readPanels);
  // Popup chi tiết: mở sẵn khi vào trang bằng link có ô (?n=…); vị trí giữ nguyên giữa các lần mở.
  const [detailOpen, setDetailOpen] = useState(() => searchParams.has('n'));
  const [popupPosition, setPopupPosition] = useState<PopupPosition | null>(null);
  const closeDetail = useCallback(() => setDetailOpen(false), []);

  const togglePanel = (key: keyof PanelVisibility) =>
    setPanels((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      savePanels(next);
      return next;
    });

  const features = useMemo(() => map?.features ?? [], [map]);
  const feature = features.find((item) => item.id === searchParams.get('f')) ?? features[0];
  const root = useMemo(() => (feature ? toRootNode(feature) : null), [feature]);
  const requestedNodeId = searchParams.get('n');

  const selectedPath = useMemo(() => {
    if (!root) return [];
    return (requestedNodeId ? findPath(root, requestedNodeId) : null) ?? [root];
  }, [root, requestedNodeId]);
  const selected = selectedPath[selectedPath.length - 1];
  const highlightIds = useMemo(() => new Set(selectedPath.map((item) => item.id)), [selectedPath]);

  // Các tổ tiên của ô đang chọn luôn mở để ô đó nhìn thấy được.
  const expandedIds = useMemo(() => {
    const ids = new Set(expanded);
    selectedPath.slice(0, -1).forEach((item) => ids.add(item.id));
    return ids;
  }, [expanded, selectedPath]);

  const fileDescriptions = useMemo(() => map?.fileDescriptions ?? {}, [map]);
  const hits = useMemo(() => searchNodes(features, query, fileDescriptions), [features, query, fileDescriptions]);

  const select = (featureId: string, nodeId: string | null, scrollTo = false) => {
    const next = new URLSearchParams(searchParams);
    next.set('f', featureId);
    if (nodeId) next.set('n', nodeId);
    else next.delete('n');
    setSearchParams(next, { replace: true });
    if (scrollTo) setFocus({ id: nodeId ?? featureId, nonce: Date.now() });
  };

  const changeFeature = (featureId: string) => {
    if (featureId !== feature?.id) setExpanded(new Set());
    setDetailOpen(false);
    select(featureId, null, true);
  };

  const collapse = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    // Ô đang chọn nằm trong nhánh vừa thu gọn → chuyển chọn lên ô thu gọn.
    if (feature && selected && selected.id !== id && highlightIds.has(id)) select(feature.id, id);
  };

  const expand = (id: string) => setExpanded((prev) => new Set(prev).add(id));

  // Bấm ô: chọn ô, mở popup chi tiết (popup đang mở ô khác thì chuyển sang ô mới) và mở nhánh con.
  // Bấm lại đúng ô đang hiện trong popup: đóng popup (thu gọn nhánh dùng nút tròn bên phải ô).
  const handleNodeClick = (id: string) => {
    if (!root || !feature) return;
    if (detailOpen && id === selected?.id) {
      setDetailOpen(false);
      return;
    }
    setDetailOpen(true);
    if (id === root.id) {
      select(feature.id, null);
      return;
    }
    const item = findPath(root, id)?.at(-1);
    if (!item) return;
    select(feature.id, id);
    if (item.children.length > 0) {
      expand(id);
      setFocus({ id, nonce: Date.now(), align: 'start' });
    }
  };

  const handleToggle = (id: string) => {
    if (expandedIds.has(id)) collapse(id);
    else expand(id);
  };

  const handleSelectHit = (hit: SearchHit) => {
    if (hit.featureId !== feature?.id) setExpanded(new Set());
    setQuery('');
    setDetailOpen(true);
    select(hit.featureId, hit.node.id, true);
  };

  const changeZoom = (delta: number) =>
    setZoom((value) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((value + delta) * 10) / 10)));

  return (
    // Toàn màn hình (MainLayout không vẽ Header/Footer cho route này). Màn hình rộng (xl): cố định đúng
    // chiều cao cửa sổ, mỗi cột tự cuộn; màn hình hẹp hơn: trang cuộn bình thường.
    <div className="flex min-h-screen flex-col bg-white text-neutral-900 xl:h-screen xl:overflow-hidden">
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-neutral-200 bg-white px-4 py-2.5">
        <Link
          to="/admin/metrics"
          className="flex items-center gap-1 rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition-colors duration-200 hover:bg-neutral-100"
        >
          <span aria-hidden="true">←</span> {t('projectMap.backToAdmin')}
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold tracking-tight">{t('projectMap.title')}</h1>
          <p className="truncate text-xs text-neutral-500">
            {t('projectMap.subtitle')}
            {map && (
              <span className="ml-1 font-semibold text-neutral-700">
                {t('projectMap.stats', { features: map.stats.features, nodes: map.stats.nodes, files: map.stats.files })}
              </span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void reload()}
          className="rounded-md bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white transition-colors duration-200 hover:bg-neutral-700"
        >
          {t('admin.reload')}
        </button>
      </header>

      <main className="flex min-h-0 flex-1 flex-col gap-3 p-3">
        {error && (
          <div className="rounded-lg border border-neutral-900 bg-white px-4 py-3 text-sm font-semibold">{error}</div>
        )}

        {isLoading && !map && (
          <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-600">
            {t('projectMap.loading')}
          </div>
        )}

        {map && features.length === 0 && (
          <p className="rounded-lg border border-dashed border-neutral-300 px-6 py-12 text-center text-sm text-neutral-500">
            {t('projectMap.empty')}
          </p>
        )}

        {feature && root && selected && (
          // Màn hình nhỏ: xếp dọc. lg trở lên: danh sách | sơ đồ. Chi tiết nằm trong popup nổi.
          // Cột danh sách thu gọn bằng cách co độ rộng về 0 (có hiệu ứng) thay vì gỡ khỏi DOM.
          <div className="flex flex-col lg:flex-row xl:min-h-0 xl:flex-1">
            <div
              data-testid="project-map-sidebar"
              className={`shrink-0 overflow-hidden transition-[width,opacity] duration-300 ease-out motion-reduce:transition-none xl:min-h-0 ${
                panels.sidebar ? 'mb-3 opacity-100 lg:mb-0 lg:w-68' : 'pointer-events-none opacity-0 max-lg:hidden lg:w-0'
              }`}
              {...hiddenPanelProps(panels.sidebar)}
            >
              <div className="h-full lg:w-65">
                <FeatureSidebar
                  features={features}
                  selectedFeatureId={feature.id}
                  query={query}
                  hits={hits}
                  onQueryChange={setQuery}
                  onSelectFeature={changeFeature}
                  onSelectHit={handleSelectHit}
                />
              </div>
            </div>

            <section className="flex min-w-0 flex-1 flex-col gap-3 xl:min-h-0">
              <div className="flex flex-wrap items-center gap-2">
                <ToolbarButton
                  onClick={() => togglePanel('sidebar')}
                  pressed={panels.sidebar}
                  label={panels.sidebar ? t('projectMap.hideSidebar') : t('projectMap.showSidebar')}
                >
                  {panels.sidebar ? '«' : '»'} {t('projectMap.list')}
                </ToolbarButton>
                {/* basis nhỏ + flex-1: tiêu đề co lại (cắt "…") trước khi thanh công cụ phải xuống dòng. */}
                <h2 className="min-w-0 flex-1 basis-24 truncate text-base font-bold">{feature.title}</h2>
                <ToolbarButton onClick={() => setExpanded(new Set(collectExpandableIds(root)))}>{t('projectMap.expandAll')}</ToolbarButton>
                <ToolbarButton
                  onClick={() => {
                    setExpanded(new Set());
                    setDetailOpen(false);
                    select(feature.id, null, true);
                  }}
                >
                  {t('projectMap.collapseAll')}
                </ToolbarButton>
                <div className="flex items-center overflow-hidden rounded-md border border-neutral-300 bg-white">
                  <button type="button" aria-label={t('projectMap.zoomOut')} onClick={() => changeZoom(-ZOOM_STEP)} className="px-2.5 py-1.5 text-sm transition-colors duration-200 hover:bg-neutral-100">
                    −
                  </button>
                  <button type="button" onClick={() => setZoom(1)} className="min-w-14 border-x border-neutral-300 px-2 py-1.5 text-xs font-semibold text-neutral-700 transition-colors duration-200 hover:bg-neutral-100">
                    {Math.round(zoom * 100)}%
                  </button>
                  <button type="button" aria-label={t('projectMap.zoomIn')} onClick={() => changeZoom(ZOOM_STEP)} className="px-2.5 py-1.5 text-sm transition-colors duration-200 hover:bg-neutral-100">
                    +
                  </button>
                </div>
                <ToolbarButton onClick={() => setShowLegend((value) => !value)} pressed={showLegend}>
                  {t('projectMap.legend')}
                </ToolbarButton>
              </div>

              {/* Chú giải mở / đóng bằng hiệu ứng co giãn chiều cao (grid-rows 0fr ↔ 1fr). */}
              <div
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                  showLegend ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                }`}
                {...hiddenPanelProps(showLegend)}
              >
                <div className="min-h-0 overflow-hidden">
                  <Legend />
                </div>
              </div>

              <MindMapCanvas
                root={root}
                expandedIds={expandedIds}
                selectedId={selected.id}
                highlightIds={highlightIds}
                zoom={zoom}
                focus={focus}
                onNodeClick={handleNodeClick}
                onToggle={handleToggle}
              />
              <p className="text-xs text-neutral-400">
                {t('projectMap.help')}
              </p>
            </section>
          </div>
        )}

        {feature && root && selected && detailOpen && (
          <DetailPopup
            title={feature.title}
            position={popupPosition}
            onMove={setPopupPosition}
            onClose={closeDetail}
          >
            <NodeDetailPanel
              feature={feature}
              path={selectedPath}
              fileDescriptions={fileDescriptions}
              onSelect={handleNodeClick}
            />
          </DetailPopup>
        )}
      </main>
    </div>
  );
};

const ToolbarButton = ({
  children,
  onClick,
  pressed,
  label
}: {
  children: ReactNode;
  onClick: () => void;
  pressed?: boolean;
  /** Tên đọc cho trình đọc màn hình / tooltip khi chữ trên nút là ký hiệu. */
  label?: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={pressed}
    aria-label={label}
    title={label}
    className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors duration-200 ${
      pressed ? 'border-neutral-900 bg-neutral-100 text-neutral-900 hover:bg-neutral-200' : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100'
    }`}
  >
    {children}
  </button>
);

const Legend = () => {
  const { t } = useT();
  return (
    <ul className="grid gap-x-4 gap-y-1.5 rounded-lg border border-neutral-200 bg-white p-4 text-xs sm:grid-cols-2 xl:grid-cols-3">
      {(Object.keys(LAYER_STYLES) as FlowLayer[]).map((layer) => (
        <li key={layer} className="flex items-center gap-2">
          <span
            className={`h-3 w-3 shrink-0 rounded-sm border border-neutral-300 ${LAYER_STYLES[layer].bar}`}
            aria-hidden="true"
          />
          <span className="font-semibold text-neutral-800">{t(LAYER_STYLES[layer].labelKey)}</span>
          <span className="truncate text-neutral-400">{LAYER_STYLES[layer].whereKey ? t(LAYER_STYLES[layer].whereKey) : LAYER_STYLES[layer].where}</span>
        </li>
      ))}
    </ul>
  );
};
