// Tác dụng: Hàm viết tắt để khai báo luồng cho gọn: mỗi hàm tạo một bước (FlowStepSpec) theo tầng
//   (trang, hook, API client, route, controller, service, model...). Đường dẫn tính từ thư mục backend/.
import { FlowLayer, FlowStepSpec, HttpMethod } from '../flow-types';

/** Phần mô tả cho người đọc: làm gì (does, bắt buộc), làm như thế nào (how), lưu ý (note). */
export interface StepText {
  does?: string;
  how?: string[];
  note?: string;
}

interface StepOptions extends StepText {
  symbols?: string[];
  children?: FlowStepSpec[];
}

const applyText = (step: FlowStepSpec, text: StepText): FlowStepSpec => {
  if (text.does) step.does = text.does;
  if (text.how?.length) step.how = text.how;
  if (text.note) step.note = text.note;
  return step;
};

const make =
  (layer: FlowLayer, prefix: string) =>
  (title: string, file: string | null, options: StepOptions = {}): FlowStepSpec => {
    const step: FlowStepSpec = { title, layer };
    if (file) step.file = `${prefix}${file}`;
    if (options.symbols) step.symbols = options.symbols;
    applyText(step, options);
    if (options.children) step.children = options.children;
    return step;
  };

// ---- Client (đường dẫn tính từ client/src/) ----
export const page = make('page', 'client/src/');
export const component = make('component', 'client/src/');
export const hook = make('hook', 'client/src/');
export const apiClient = make('api-client', 'client/src/');

// ---- Backend (đường dẫn tính từ src/) ----
export const middleware = make('middleware', 'src/');
export const validator = make('validator', 'src/');
export const controller = make('controller', 'src/');
export const service = make('service', 'src/');
export const domain = make('domain', 'src/');
export const ai = make('ai', 'src/');
export const repository = make('repository', 'src/');
export const model = make('model', 'src/');
export const job = make('job', 'src/');
export const infra = make('infra', 'src/');
export const config = make('config', 'src/');
export const util = make('util', 'src/');
export const script = make('script', 'src/');

/** Nhóm bước không gắn file (chỉ để gom nhánh trên sơ đồ). */
export const group = (title: string, children: FlowStepSpec[], text: StepText = {}): FlowStepSpec => {
  const step = applyText({ title, layer: 'group' }, text);
  step.children = children;
  return step;
};

/**
 * Một endpoint backend.
 * @param routeFile tên file trong src/routes/, VD `interview.route.ts`
 * @param mount tiền tố được gắn trong routes/index.ts, VD `/interviews`
 */
export const route = (
  routeFile: string,
  mount: string,
  method: HttpMethod,
  path: string,
  options: StepOptions = {}
): FlowStepSpec => {
  const fullPath = `/api/v1${mount}${path === '/' ? '' : path}`;
  const step: FlowStepSpec = {
    title: `${method} ${fullPath}`,
    layer: 'route',
    file: `src/routes/${routeFile}`,
    endpoint: { method, path, fullPath }
  };
  applyText(step, options);
  if (options.children) step.children = options.children;
  return step;
};
