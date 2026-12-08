// Tác dụng: Vẽ sơ đồ mind-map của một chức năng (đen - trắng): ô chữ nhật theo tầng, đường cong nối
//   cha → con, nút mở / thu gọn nhánh có hiệu ứng (ô mới trượt ra, ô bị thu gọn mờ dần về ô cha, ô còn
//   lại và đường nối di chuyển mượt), kéo nền để di chuyển, phóng to / thu nhỏ, tự cuộn tới ô được chọn.
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';

import { LAYER_STYLES, METHOD_STYLES } from './layerStyles';
import { layoutMindMap, type MindMapEdge, type MindMapLayout, type PositionedNode } from './layoutTree';
import { fileBaseName, isFeatureRoot, type FeatureRootNode, type MapItem } from './treeUtils';
import { useT } from '../../i18n/translate';

export interface FocusRequest {
  id: string;
  /** Tăng mỗi lần yêu cầu để cuộn lại cả khi cùng một id. */
  nonce: number;
  /** `center`: đưa ô vào giữa; `start`: đưa ô sát trái để thấy các nhánh con vừa mở bên phải. */
  align?: 'center' | 'start';
}

interface MindMapCanvasProps {
  root: FeatureRootNode;
  expandedIds: ReadonlySet<string>;
  selectedId: string;
  /** Các id trên đường từ gốc tới ô đang chọn (để tô đậm đường nối). */
  highlightIds: ReadonlySet<string>;
  zoom: number;
  focus: FocusRequest | null;
  onNodeClick: (id: string) => void;
  onToggle: (id: string) => void;
}

/** Thời gian hiệu ứng (ms); khớp với `duration-300` và `--animate-map-*` trong index.css. */
const TRANSITION_MS = 320;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

type Layout = MindMapLayout<MapItem>;
type Positioned = PositionedNode<MapItem>;

interface RenderedNode {
  node: Positioned;
  /** Ô đang biến mất (nhánh vừa thu gọn): vẽ thêm một nhịp để chạy hiệu ứng rồi mới gỡ. */
  leaving: boolean;
}

const countDescendants = (item: MapItem): number =>
  item.children.reduce((total, child) => total + 1 + countDescendants(child), 0);

const buildParentMap = (root: MapItem) => {
  const parents = new Map<string, string>();
  const visit = (item: MapItem) =>
    item.children.forEach((child) => {
      parents.set(child.id, item.id);
      visit(child);
    });
  visit(root);
  return parents;
};

/**
 * Ghép layout hiện tại với các ô / đường nối của layout trước đó đã biến mất. Ô biến mất được đặt tại
 * vị trí ô tổ tiên gần nhất còn hiện, nên CSS transition sẽ "thu" nó về ô cha. Đổi chức năng thì không ghép.
 */
const withLeaving = (current: Layout, previous: Layout, parents: Map<string, string>) => {
  const nodes: RenderedNode[] = current.nodes.map((node) => ({ node, leaving: false }));
  const edges = current.edges.map((edge) => ({ edge, leaving: false }));
  if (previous === current || previous.nodes[0]?.item.id !== current.nodes[0]?.item.id) return { nodes, edges };

  const visible = new Map(current.nodes.map((node) => [node.item.id, node]));
  const anchorOf = (id: string): Positioned | undefined => {
    let parentId = parents.get(id);
    while (parentId && !visible.has(parentId)) parentId = parents.get(parentId);
    return parentId ? visible.get(parentId) : undefined;
  };

  previous.nodes.forEach((node) => {
    if (visible.has(node.item.id)) return;
    const anchor = anchorOf(node.item.id);
    if (!anchor) return;
    nodes.push({ node: { ...node, x: anchor.x, y: anchor.y, isExpanded: false }, leaving: true });
  });
  const edgeIds = new Set(current.edges.map((edge) => edge.id));
  previous.edges.forEach((edge) => {
    if (!edgeIds.has(edge.id)) edges.push({ edge, leaving: true });
  });
  return { nodes, edges };
};

export const MindMapCanvas = ({
  root,
  expandedIds,
  selectedId,
  highlightIds,
  zoom,
  focus,
  onNodeClick,
  onToggle
}: MindMapCanvasProps) => {
  const layout = useMemo(() => layoutMindMap<MapItem>(root, expandedIds), [root, expandedIds]);
  const parents = useMemo(() => buildParentMap(root), [root]);
  // Layout "đã ổn định" (sau khi hiệu ứng chạy xong). Khác layout hiện tại = đang có ô biến mất.
  const [settled, setSettled] = useState(layout);
  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const handledFocus = useRef<number | null>(null);
  // Mở trang bằng link có sẵn ô đang chọn (?n=…): cuộn tới ô đó một lần khi sơ đồ vẽ xong.
  const initialScrollDone = useRef(false);

  useEffect(() => {
    if (settled === layout) return;
    const timer = window.setTimeout(() => setSettled(layout), TRANSITION_MS + 20);
    return () => window.clearTimeout(timer);
  }, [layout, settled]);

  const rendered = useMemo(() => withLeaving(layout, settled, parents), [layout, settled, parents]);

  useEffect(() => {
    const container = scrollRef.current;
    if (initialScrollDone.current || !container || typeof container.scrollTo !== 'function') return;
    initialScrollDone.current = true;
    const target = layout.nodes.find((node) => node.item.id === selectedId);
    if (!target || target.isRoot) return;
    const left = (target.x + target.width / 2) * zoom - container.clientWidth / 2;
    const top = (target.y + target.height / 2) * zoom - container.clientHeight / 2;
    requestAnimationFrame(() => container.scrollTo({ left: Math.max(0, left), top: Math.max(0, top) }));
    // Chỉ chạy một lần lúc vẽ lần đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  // Cuộn tới ô được yêu cầu (từ kết quả tìm kiếm hoặc khi đổi chức năng).
  useEffect(() => {
    const container = scrollRef.current;
    if (!focus || !container || handledFocus.current === focus.nonce) return;
    // Ô đích có thể chưa có trong layout (URL đổi ở lượt render sau) → chờ layout kế tiếp.
    const target = layout.nodes.find((node) => node.item.id === focus.id);
    if (!target || typeof container.scrollTo !== 'function') return;
    handledFocus.current = focus.nonce;
    const left =
      focus.align === 'start'
        ? target.x * zoom - 24
        : (target.x + target.width / 2) * zoom - container.clientWidth / 2;
    const top = (target.y + target.height / 2) * zoom - container.clientHeight / 2;
    // Chờ trình duyệt cập nhật kích thước vùng cuộn theo layout mới rồi mới cuộn (cuộn mượt).
    requestAnimationFrame(() =>
      container.scrollTo({ left: Math.max(0, left), top: Math.max(0, top), behavior: 'smooth' })
    );
    // Mỗi yêu cầu (nonce) chỉ cuộn một lần; đổi zoom không tự cuộn lại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, layout]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    const container = scrollRef.current;
    if (!container) return;
    drag.current = { x: event.clientX, y: event.clientY, left: container.scrollLeft, top: container.scrollTop };
    container.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const container = scrollRef.current;
    if (!drag.current || !container) return;
    container.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
    container.scrollTop = drag.current.top - (event.clientY - drag.current.y);
  };

  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div
      ref={scrollRef}
      data-testid="mindmap-canvas"
      className="relative h-[70vh] min-h-105 cursor-grab overflow-auto rounded-xl border border-neutral-200 bg-neutral-50 active:cursor-grabbing xl:h-auto xl:min-h-0 xl:flex-1"
      style={{
        backgroundImage: 'radial-gradient(rgb(0 0 0 / 0.07) 1px, transparent 1px)',
        backgroundSize: '22px 22px'
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="relative" style={{ width: layout.width * zoom, height: layout.height * zoom }}>
        <div
          className="absolute left-0 top-0 transition-transform duration-300 ease-out motion-reduce:transition-none"
          style={{ width: layout.width, height: layout.height, transform: `scale(${zoom})`, transformOrigin: '0 0' }}
        >
          <svg
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
            width={layout.width}
            height={layout.height}
            aria-hidden="true"
          >
            {rendered.edges.map(({ edge, leaving }) => (
              <MindMapEdgePath
                key={edge.id}
                edge={edge}
                leaving={leaving}
                active={!leaving && highlightIds.has(edge.fromId) && highlightIds.has(edge.toId)}
              />
            ))}
          </svg>

          {rendered.nodes.map(({ node, leaving }) => (
            <MindMapNode
              key={node.item.id}
              node={node}
              leaving={leaving}
              selected={!leaving && node.item.id === selectedId}
              onClick={onNodeClick}
              onToggle={onToggle}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

const MindMapEdgePath = ({ edge, leaving, active }: { edge: MindMapEdge; leaving: boolean; active: boolean }) => (
  <path
    d={edge.path}
    fill="none"
    strokeLinecap="round"
    className={`animate-map-fade motion-reduce:transition-none ${active ? 'stroke-neutral-900' : 'stroke-neutral-300'}`}
    strokeWidth={active ? 2 : 1.4}
    style={{
      opacity: leaving ? 0 : 1,
      transition: `d ${TRANSITION_MS}ms ${EASE}, opacity ${TRANSITION_MS}ms ease-out, stroke ${TRANSITION_MS}ms ease-out, stroke-width ${TRANSITION_MS}ms ease-out`
    }}
  />
);

interface MindMapNodeProps {
  node: Positioned;
  leaving: boolean;
  selected: boolean;
  onClick: (id: string) => void;
  onToggle: (id: string) => void;
}

const MindMapNode = ({ node, leaving, selected, onClick, onToggle }: MindMapNodeProps) => {
  const { t } = useT();
  const { item } = node;
  const wrapperClass = `absolute animate-map-enter transition-[top,left,opacity,scale] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
    leaving ? 'pointer-events-none scale-90 opacity-0' : 'opacity-100'
  }`;
  const position = { left: node.x, top: node.y, width: node.width, height: node.height };
  // Ô đang biến mất: ẩn khỏi trình đọc màn hình và không bấm / tab tới được.
  const leavingProps = leaving ? { 'aria-hidden': true, inert: true } : {};

  if (isFeatureRoot(item)) {
    return (
      <div className={wrapperClass} style={position} {...leavingProps}>
        <button
          type="button"
          onClick={() => onClick(item.id)}
          className={`flex h-full w-full flex-col justify-center rounded-xl bg-neutral-900 px-4 text-left text-white shadow-sm transition-colors duration-200 hover:bg-neutral-800 ${
            selected ? 'ring-2 ring-neutral-400 ring-offset-2 ring-offset-neutral-50' : ''
          }`}
        >
          <span className="truncate text-[15px] font-bold">{item.title}</span>
          <span className="mt-0.5 line-clamp-2 text-xs leading-4 text-neutral-300">{item.summary}</span>
          <span className="mt-1 text-[11px] text-neutral-400">{t('projectMap.rootHint', { count: countDescendants(item) })}</span>
        </button>
      </div>
    );
  }

  const style = LAYER_STYLES[item.layer];
  const descendants = countDescendants(item);
  const isGroup = item.layer === 'group';

  return (
    <div className={wrapperClass} style={position} {...leavingProps}>
      <button
        type="button"
        onClick={() => onClick(item.id)}
        aria-expanded={node.hasChildren ? node.isExpanded : undefined}
        title={item.does ? `${item.title}: ${item.does}` : item.title}
        className={`relative flex h-full w-full flex-col justify-center overflow-hidden rounded-lg border py-2 pl-4 pr-6 text-left transition-[border-color,box-shadow,background-color] duration-200 hover:border-neutral-400 hover:shadow-sm ${
          isGroup ? 'border-dashed bg-neutral-50' : 'bg-white'
        } ${selected ? 'border-neutral-900 shadow-md ring-1 ring-neutral-900' : 'border-neutral-200'}`}
      >
        <span className={`absolute inset-y-0 left-0 w-1 ${style.bar}`} aria-hidden="true" />
        <span className="truncate text-sm font-semibold text-neutral-900">{item.title}</span>
        {/* Bước này làm gì: tối đa 2 dòng, đầy đủ ở khung chi tiết. */}
        {item.does && (
          <span className="mt-0.5 line-clamp-2 text-xs leading-4 text-neutral-600">{item.does.replace(/`/g, '')}</span>
        )}
        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-[11px] text-neutral-400">
          {item.endpoint ? (
            <>
              <span className={`shrink-0 rounded px-1 text-[10px] font-bold ${METHOD_STYLES[item.endpoint.method]}`}>
                {item.endpoint.method}
              </span>
              <span className="truncate font-mono">{item.endpoint.path}</span>
            </>
          ) : item.file ? (
            <span className="truncate font-mono">{fileBaseName(item.file)}</span>
          ) : (
            <span className="truncate">{t(style.labelKey)}</span>
          )}
        </span>
      </button>

      {node.hasChildren && (
        <button
          type="button"
          onClick={() => onToggle(item.id)}
          aria-label={t(node.isExpanded ? 'projectMap.collapseNode' : 'projectMap.expandNode', { title: item.title })}
          className={`absolute -right-3 top-1/2 flex h-6 min-w-6 -translate-y-1/2 items-center justify-center rounded-full border px-1 text-[11px] font-bold transition-colors duration-200 ${
            node.isExpanded
              ? 'border-neutral-300 bg-white text-neutral-600 hover:bg-neutral-100'
              : 'border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-700'
          }`}
        >
          {node.isExpanded ? '‹' : descendants}
        </button>
      )}
    </div>
  );
};
