// Tác dụng: Kiểu dữ liệu sơ đồ luồng chức năng (bản sao của backend services/project-map/flow-spec.ts,
//   phần trả về client).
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

export const FEATURE_GROUP_LABEL: Record<FeatureGroup, string> = {
  USER: 'Người dùng',
  INTERVIEW: 'Phỏng vấn',
  ADMIN: 'Quản trị',
  SYSTEM: 'Hệ thống'
};

export const FEATURE_GROUP_ORDER: FeatureGroup[] = ['USER', 'INTERVIEW', 'ADMIN', 'SYSTEM'];
