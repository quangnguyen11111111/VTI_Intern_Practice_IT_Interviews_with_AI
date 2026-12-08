// Tác dụng: Kiểu dữ liệu của "Sơ đồ luồng chức năng" (trang admin /admin/project-map): khai báo luồng viết tay
//   (FeatureFlowSpec/FlowStepSpec, có does / how / note cho người mới) và dạng đã dựng trả về client
//   (ProjectMap/ProjectMapNode, schemaVersion 2); giới hạn độ dài `DOES_MAX_LENGTH`.

/** Tầng kiến trúc của một bước – quyết định màu và nhãn ô trên sơ đồ. */
export const FLOW_LAYERS = [
  'group',
  'page',
  'component',
  'hook',
  'api-client',
  'route',
  'middleware',
  'validator',
  'controller',
  'service',
  'domain',
  'ai',
  'repository',
  'model',
  'job',
  'infra',
  'config',
  'util',
  'script'
] as const;

export type FlowLayer = (typeof FLOW_LAYERS)[number];

export const FEATURE_GROUPS = ['USER', 'INTERVIEW', 'ADMIN', 'SYSTEM'] as const;
export type FeatureGroup = (typeof FEATURE_GROUPS)[number];

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Một endpoint backend, đường dẫn đúng như trong file route (tương đối với tiền tố mount). */
export interface FlowEndpoint {
  method: HttpMethod;
  /** Đường dẫn trong file route, VD `/:id/turns`. */
  path: string;
  /** Đường dẫn đầy đủ để hiển thị, VD `/api/v1/interviews/:id/turns`. */
  fullPath: string;
}

/** Một bước trong luồng (viết tay). Mô tả file KHÔNG viết ở đây: lấy tự động từ dòng `// Tác dụng:`. */
export interface FlowStepSpec {
  title: string;
  layer: FlowLayer;
  /** Đường dẫn tương đối với thư mục `backend/`, VD `src/services/fit/FitEngine.ts`. */
  file?: string;
  /** Tên hàm / class / method xử lý trong file (được kiểm tra là có tồn tại). */
  symbols?: string[];
  /** Chỉ cho bước layer `route`: endpoint được khai báo trong file. */
  endpoint?: FlowEndpoint;
  /**
   * BẮT BUỘC (script sinh sơ đồ báo lỗi nếu thiếu): một câu nói bước này LÀM GÌ trong luồng, viết cho người
   * mới vào dự án. Hiện ngay trên ô. Tối đa DOES_MAX_LENGTH ký tự.
   */
  does?: string;
  /** Bước này làm NHƯ THẾ NÀO: các ý theo thứ tự xử lý (hiện dạng danh sách đánh số ở khung chi tiết). */
  how?: string[];
  /** Lưu ý thêm: điều dễ nhầm, quy ước, giới hạn (khác với tác dụng chung của file). */
  note?: string;
  children?: FlowStepSpec[];
}

/** Độ dài tối đa của `does`: trên ô chỉ hiện 2 dòng, câu đầy đủ ở khung chi tiết; dài hơn thì chuyển sang `how`. */
export const DOES_MAX_LENGTH = 160;

export interface FeatureFlowSpec {
  /** Mã ngắn kebab-case, duy nhất. */
  id: string;
  title: string;
  group: FeatureGroup;
  /** Một hai câu: chức năng này làm gì, người dùng bắt đầu từ đâu. */
  summary: string;
  children: FlowStepSpec[];
}

/** Một ô trên sơ đồ sau khi dựng. */
export interface ProjectMapNode {
  /** Mã ổn định theo vị trí: `<featureId>.<i>.<j>...` */
  id: string;
  title: string;
  layer: FlowLayer;
  file?: string;
  symbols?: string[];
  endpoint?: FlowEndpoint;
  does?: string;
  how?: string[];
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
  /** 2: thêm `does` / `how` cho từng ô. */
  schemaVersion: 2;
  stats: {
    features: number;
    nodes: number;
    files: number;
  };
  features: ProjectMapFeature[];
  /** Đường dẫn file → mô tả lấy tự động từ dòng `// Tác dụng:` đầu file (mỗi file một lần). */
  fileDescriptions: Record<string, string>;
}

/** Lỗi phát hiện khi dựng sơ đồ (file không tồn tại, thiếu hàm, thiếu dòng Tác dụng...). */
export interface ProjectMapProblem {
  nodeId: string;
  message: string;
}
