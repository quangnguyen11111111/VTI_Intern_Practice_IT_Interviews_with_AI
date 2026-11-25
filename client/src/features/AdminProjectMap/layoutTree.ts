// Tác dụng: Tính toạ độ cho sơ đồ mind-map nằm ngang (gốc bên trái, nhánh con bên phải, cha căn giữa
//   theo các con) và đường cong nối các ô. Hàm thuần, chỉ tính cho các nhánh đang mở.
export const NODE_WIDTH = 288;
export const NODE_HEIGHT = 96;
export const ROOT_WIDTH = 288;
export const COLUMN_GAP = 64;
export const ROW_GAP = 12;
export const CANVAS_PADDING = 24;

export interface TreeItem {
  id: string;
  children: TreeItem[];
}

export interface PositionedNode<T extends TreeItem> {
  item: T;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  isRoot: boolean;
  hasChildren: boolean;
  isExpanded: boolean;
}

export interface MindMapEdge {
  id: string;
  fromId: string;
  toId: string;
  /** Đường SVG (cubic bezier) từ cạnh phải của cha tới cạnh trái của con. */
  path: string;
}

export interface MindMapLayout<T extends TreeItem> {
  nodes: PositionedNode<T>[];
  edges: MindMapEdge[];
  width: number;
  height: number;
}

const columnX = (depth: number): number =>
  depth === 0 ? CANVAS_PADDING : CANVAS_PADDING + ROOT_WIDTH + COLUMN_GAP + (depth - 1) * (NODE_WIDTH + COLUMN_GAP);

/**
 * Dàn trang cây. Gốc luôn mở; các ô khác chỉ hiện con khi id nằm trong `expanded`.
 */
export const layoutMindMap = <T extends TreeItem>(root: T, expanded: ReadonlySet<string>): MindMapLayout<T> => {
  const isOpen = (item: TreeItem, depth: number) => item.children.length > 0 && (depth === 0 || expanded.has(item.id));

  // Lượt 1: chiều cao mỗi cây con (chỉ tính nhánh đang mở).
  const heights = new Map<string, number>();
  const measure = (item: TreeItem, depth: number): number => {
    let height = NODE_HEIGHT;
    if (isOpen(item, depth)) {
      const childrenHeight =
        item.children.reduce((sum, child) => sum + measure(child, depth + 1), 0) + ROW_GAP * (item.children.length - 1);
      height = Math.max(NODE_HEIGHT, childrenHeight);
    }
    heights.set(item.id, height);
    return height;
  };
  const totalHeight = measure(root, 0);

  // Lượt 2: đặt toạ độ, cha nằm giữa khối con.
  const nodes: PositionedNode<T>[] = [];
  const edges: MindMapEdge[] = [];
  let maxRight = 0;

  const place = (item: T, depth: number, top: number) => {
    const subtreeHeight = heights.get(item.id) ?? NODE_HEIGHT;
    const width = depth === 0 ? ROOT_WIDTH : NODE_WIDTH;
    const x = columnX(depth);
    const y = top + subtreeHeight / 2 - NODE_HEIGHT / 2;
    const open = isOpen(item, depth);

    nodes.push({
      item,
      x,
      y,
      width,
      height: NODE_HEIGHT,
      depth,
      isRoot: depth === 0,
      hasChildren: item.children.length > 0,
      isExpanded: open
    });
    maxRight = Math.max(maxRight, x + width);

    if (!open) return;

    const childrenHeight =
      item.children.reduce((sum, child) => sum + (heights.get(child.id) ?? NODE_HEIGHT), 0) +
      ROW_GAP * (item.children.length - 1);
    let cursor = top + (subtreeHeight - childrenHeight) / 2;
    const startX = x + width;
    const startY = y + NODE_HEIGHT / 2;

    for (const child of item.children as T[]) {
      const childHeight = heights.get(child.id) ?? NODE_HEIGHT;
      const endX = columnX(depth + 1);
      const endY = cursor + childHeight / 2;
      const midX = startX + (endX - startX) / 2;
      edges.push({
        id: `${item.id}->${child.id}`,
        fromId: item.id,
        toId: child.id,
        path: `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`
      });
      place(child, depth + 1, cursor);
      cursor += childHeight + ROW_GAP;
    }
  };

  place(root, 0, CANVAS_PADDING);

  return {
    nodes,
    edges,
    width: maxRight + CANVAS_PADDING,
    height: totalHeight + CANVAS_PADDING * 2
  };
};
