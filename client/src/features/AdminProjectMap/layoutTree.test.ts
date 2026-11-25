// Tác dụng: Kiểm thử hàm dàn trang mind-map: chỉ hiện nhánh đang mở, cha căn giữa theo con, cột theo độ
//   sâu, đường nối cha → con.
import { describe, expect, it } from 'vitest';

import {
  CANVAS_PADDING,
  COLUMN_GAP,
  layoutMindMap,
  NODE_HEIGHT,
  NODE_WIDTH,
  ROOT_WIDTH,
  ROW_GAP,
  type TreeItem
} from './layoutTree';

const leaf = (id: string): TreeItem => ({ id, children: [] });
const tree: TreeItem = {
  id: 'root',
  children: [{ id: 'a', children: [leaf('a1'), leaf('a2'), leaf('a3')] }, leaf('b')]
};

const byId = (layout: ReturnType<typeof layoutMindMap>) =>
  Object.fromEntries(layout.nodes.map((node) => [node.item.id, node]));

describe('layoutMindMap', () => {
  it('gốc luôn mở, nhánh con đóng thì không hiện cháu', () => {
    const layout = layoutMindMap(tree, new Set());
    expect(layout.nodes.map((node) => node.item.id)).toEqual(['root', 'a', 'b']);
    expect(layout.edges.map((edge) => edge.id)).toEqual(['root->a', 'root->b']);

    const nodes = byId(layout);
    expect(nodes.root.isRoot).toBe(true);
    expect(nodes.a.hasChildren).toBe(true);
    expect(nodes.a.isExpanded).toBe(false);
    expect(nodes.b.hasChildren).toBe(false);
  });

  it('đặt cột theo độ sâu và căn cha giữa các con', () => {
    const layout = layoutMindMap(tree, new Set(['a']));
    const nodes = byId(layout);

    expect(nodes.root.x).toBe(CANVAS_PADDING);
    expect(nodes.a.x).toBe(CANVAS_PADDING + ROOT_WIDTH + COLUMN_GAP);
    expect(nodes.a1.x).toBe(nodes.a.x + NODE_WIDTH + COLUMN_GAP);

    // a1, a2, a3 xếp liền nhau; a nằm giữa a1 và a3.
    expect(nodes.a2.y - nodes.a1.y).toBe(NODE_HEIGHT + ROW_GAP);
    expect(nodes.a.y).toBe(nodes.a2.y);
    // b nằm dưới khối của a.
    expect(nodes.b.y).toBeGreaterThan(nodes.a3.y);

    const childrenBlock = 3 * NODE_HEIGHT + 2 * ROW_GAP;
    expect(layout.height).toBe(childrenBlock + ROW_GAP + NODE_HEIGHT + CANVAS_PADDING * 2);
    expect(layout.width).toBe(nodes.a1.x + NODE_WIDTH + CANVAS_PADDING);
  });

  it('đường nối đi từ cạnh phải của cha tới cạnh trái của con', () => {
    const layout = layoutMindMap(tree, new Set(['a']));
    const nodes = byId(layout);
    const edge = layout.edges.find((item) => item.id === 'a->a1');

    const startX = nodes.a.x + NODE_WIDTH;
    const startY = nodes.a.y + NODE_HEIGHT / 2;
    const endY = nodes.a1.y + NODE_HEIGHT / 2;
    expect(edge?.path.startsWith(`M ${startX} ${startY} `)).toBe(true);
    expect(edge?.path.endsWith(`${nodes.a1.x} ${endY}`)).toBe(true);
  });

  it('cây chỉ có gốc vẫn dàn được', () => {
    const layout = layoutMindMap(leaf('alone'), new Set());
    expect(layout.nodes).toHaveLength(1);
    expect(layout.edges).toHaveLength(0);
    expect(layout.height).toBe(NODE_HEIGHT + CANVAS_PADDING * 2);
  });
});
