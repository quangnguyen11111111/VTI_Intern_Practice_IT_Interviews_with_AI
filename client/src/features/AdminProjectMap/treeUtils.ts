// Tác dụng: Hàm thuần thao tác trên cây sơ đồ: biến chức năng thành nút gốc, tìm đường đi từ gốc tới
//   một ô, lấy mọi id có con (để mở tất cả), tìm kiếm theo tên bước / file / hàm / mô tả.
import type { FlowLayer, ProjectMapFeature, ProjectMapNode } from './types';

/** Nút gốc của sơ đồ = chính chức năng (để dùng chung layout với các ô con). */
export interface FeatureRootNode {
  id: string;
  title: string;
  layer: FlowLayer | 'feature';
  summary: string;
  children: ProjectMapNode[];
}

export type MapItem = ProjectMapNode | FeatureRootNode;

export const isFeatureRoot = (item: MapItem): item is FeatureRootNode => item.layer === 'feature';

export const toRootNode = (feature: ProjectMapFeature): FeatureRootNode => ({
  id: feature.id,
  title: feature.title,
  layer: 'feature',
  summary: feature.summary,
  children: feature.children
});

/** Danh sách nút từ gốc tới `targetId` (gồm cả hai đầu), hoặc `null` nếu không có. */
export const findPath = (root: MapItem, targetId: string): MapItem[] | null => {
  if (root.id === targetId) return [root];
  for (const child of root.children) {
    const path = findPath(child, targetId);
    if (path) return [root, ...path];
  }
  return null;
};

/** Mọi id có ít nhất một con. */
export const collectExpandableIds = (root: MapItem): string[] => {
  const ids: string[] = [];
  const walk = (item: MapItem) => {
    if (item.children.length === 0) return;
    ids.push(item.id);
    item.children.forEach(walk);
  };
  walk(root);
  return ids;
};

export interface SearchHit {
  featureId: string;
  featureTitle: string;
  node: ProjectMapNode;
  /** Tên các bước cha, để hiển thị ngữ cảnh. */
  trail: string[];
}

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

/** Tìm ô theo tên bước, đường dẫn file, tên hàm, endpoint, mô tả (không phân biệt dấu, hoa thường). */
export const searchNodes = (
  features: ProjectMapFeature[],
  query: string,
  fileDescriptions: Record<string, string> = {},
  limit = 60
): SearchHit[] => {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const hits: SearchHit[] = [];
  const visit = (feature: ProjectMapFeature, node: ProjectMapNode, trail: string[]) => {
    if (hits.length >= limit) return;
    const haystack = normalize(
      [
        node.title,
        node.file ?? '',
        (node.symbols ?? []).join(' '),
        node.endpoint ? `${node.endpoint.method} ${node.endpoint.fullPath}` : '',
        node.does ?? '',
        ...(node.how ?? []),
        node.note ?? '',
        node.file ? (fileDescriptions[node.file] ?? '') : ''
      ].join(' ')
    );
    if (terms.every((term) => haystack.includes(term))) {
      hits.push({ featureId: feature.id, featureTitle: feature.title, node, trail });
    }
    node.children.forEach((child) => visit(feature, child, [...trail, node.title]));
  };

  for (const feature of features) {
    feature.children.forEach((child) => visit(feature, child, []));
  }
  return hits;
};

/** Tên file ngắn gọn để hiện trên ô: `FitEngine.ts`. */
export const fileBaseName = (file: string): string => file.split('/').pop() ?? file;
