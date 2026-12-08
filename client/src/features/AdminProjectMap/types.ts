// Tác dụng: Kiểu dữ liệu sơ đồ luồng chức năng (bản sao của backend services/project-map/flow-types.ts,
//   phần trả về client).
import type { MessageKey } from '../../i18n/messages/vi';
export type FlowLayer =
  | 'group'
  | 'page'
  | 'component'
  | 'hook'
  | 'api-client'
  | 'route'
  | 'middleware'
  | 'validator'
  | 'controller'
  | 'service'
  | 'domain'
  | 'ai'
  | 'repository'
  | 'model'
  | 'job'
  | 'infra'
  | 'config'
  | 'util'
  | 'script';

export type FeatureGroup = 'USER' | 'INTERVIEW' | 'ADMIN' | 'SYSTEM';

export interface FlowEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  fullPath: string;
}

export interface ProjectMapNode {
  id: string;
  title: string;
  layer: FlowLayer;
  file?: string;
  symbols?: string[];
  endpoint?: FlowEndpoint;
  /** Bước này làm gì (một câu, hiện trên ô). */
  does?: string;
  /** Làm như thế nào: các ý theo thứ tự xử lý. */
  how?: string[];
  /** Lưu ý thêm. */
  note?: string;
  children: ProjectMapNode[];
}

export interface ProjectMapFeature {
  id: string;
  title: string;
  group: FeatureGroup;
  summary: string;
  nodeCount: number;
  children: ProjectMapNode[];
}

export interface ProjectMap {
  schemaVersion: number;
  stats: { features: number; nodes: number; files: number };
  features: ProjectMapFeature[];
  /** Đường dẫn file → mô tả lấy từ dòng "Tác dụng" đầu file. */
  fileDescriptions: Record<string, string>;
}

// F-13 đợt 4: tên nhóm là KEY từ điển (messages/projectMap.ts).
export const FEATURE_GROUP_LABEL_KEY: Record<FeatureGroup, MessageKey> = {
  USER: 'projectMap.group.USER',
  INTERVIEW: 'projectMap.group.INTERVIEW',
  ADMIN: 'projectMap.group.ADMIN',
  SYSTEM: 'projectMap.group.SYSTEM'
};

export const FEATURE_GROUP_ORDER: FeatureGroup[] = ['USER', 'INTERVIEW', 'ADMIN', 'SYSTEM'];
