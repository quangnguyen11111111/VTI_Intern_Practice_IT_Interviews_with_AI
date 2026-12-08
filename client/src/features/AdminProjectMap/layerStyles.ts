// Tác dụng: Nhãn (key từ điển VI/EN), giải thích cho người mới ("tầng này là gì") và kiểu (lớp Tailwind tĩnh, chỉ đen - trắng -
//   xám) cho từng tầng kiến trúc trên sơ đồ luồng: độ đậm của vạch trái giảm dần từ giao diện → API → xử lý → dữ liệu.
import type { MessageKey } from '../../i18n/messages/vi';
import type { FlowLayer } from './types';

export interface LayerStyle {
  /** F-13 đợt 4: nhãn tầng là KEY từ điển (messages/projectMap.ts), nơi hiển thị gọi t(...). */
  labelKey: MessageKey;
  /** Nơi nằm trong dự án, hiện ở chú giải (đường dẫn, không dịch). */
  where: string;
  /** Dùng thay `where` khi chú giải là chữ cần dịch (nhánh gom bước). */
  whereKey?: MessageKey;
  /** Vạch bên trái ô + chấm chú giải (độ đậm theo tầng). */
  bar: string;
  /** Huy hiệu nhãn tầng. */
  badge: string;
  /** Giải thích cho người mới: tầng này là gì, làm nhiệm vụ gì (KEY từ điển). */
  explainKey: MessageKey;
}

const BADGE = 'border border-neutral-300 bg-white text-neutral-700';

// 4 mức xám: giao diện (đậm nhất) → nhận request → xử lý nghiệp vụ → dữ liệu / hạ tầng (nhạt nhất).
const CLIENT = 'bg-neutral-900';
const REQUEST = 'bg-neutral-600';
const LOGIC = 'bg-neutral-400';
const DATA = 'bg-neutral-300';

export const LAYER_STYLES: Record<FlowLayer, LayerStyle> = {
  group: { labelKey: 'projectMap.layer.group', where: '', whereKey: 'projectMap.layer.group.where', bar: 'bg-transparent', badge: BADGE, explainKey: 'projectMap.layer.group.explain' },
  page: { labelKey: 'projectMap.layer.page', where: 'client/src/pages', bar: CLIENT, badge: BADGE, explainKey: 'projectMap.layer.page.explain' },
  component: { labelKey: 'projectMap.layer.component', where: 'client/src/features', bar: CLIENT, badge: BADGE, explainKey: 'projectMap.layer.component.explain' },
  hook: { labelKey: 'projectMap.layer.hook', where: 'client/src/features', bar: CLIENT, badge: BADGE, explainKey: 'projectMap.layer.hook.explain' },
  'api-client': { labelKey: 'projectMap.layer.api-client', where: 'client/src/services/api', bar: CLIENT, badge: BADGE, explainKey: 'projectMap.layer.api-client.explain' },
  route: { labelKey: 'projectMap.layer.route', where: 'src/routes', bar: REQUEST, badge: BADGE, explainKey: 'projectMap.layer.route.explain' },
  middleware: { labelKey: 'projectMap.layer.middleware', where: 'src/middlewares', bar: REQUEST, badge: BADGE, explainKey: 'projectMap.layer.middleware.explain' },
  validator: { labelKey: 'projectMap.layer.validator', where: 'src/validators', bar: REQUEST, badge: BADGE, explainKey: 'projectMap.layer.validator.explain' },
  controller: { labelKey: 'projectMap.layer.controller', where: 'src/controllers', bar: REQUEST, badge: BADGE, explainKey: 'projectMap.layer.controller.explain' },
  service: { labelKey: 'projectMap.layer.service', where: 'src/services', bar: LOGIC, badge: BADGE, explainKey: 'projectMap.layer.service.explain' },
  domain: { labelKey: 'projectMap.layer.domain', where: 'src/domain', bar: LOGIC, badge: BADGE, explainKey: 'projectMap.layer.domain.explain' },
  ai: { labelKey: 'projectMap.layer.ai', where: 'src/services/ai', bar: LOGIC, badge: BADGE, explainKey: 'projectMap.layer.ai.explain' },
  job: { labelKey: 'projectMap.layer.job', where: 'src/domain/jobs', bar: LOGIC, badge: BADGE, explainKey: 'projectMap.layer.job.explain' },
  repository: { labelKey: 'projectMap.layer.repository', where: 'src/repositories', bar: DATA, badge: BADGE, explainKey: 'projectMap.layer.repository.explain' },
  model: { labelKey: 'projectMap.layer.model', where: 'src/models', bar: DATA, badge: BADGE, explainKey: 'projectMap.layer.model.explain' },
  infra: { labelKey: 'projectMap.layer.infra', where: 'src/infrastructure', bar: DATA, badge: BADGE, explainKey: 'projectMap.layer.infra.explain' },
  config: { labelKey: 'projectMap.layer.config', where: 'src/config, server.ts, app.ts', bar: DATA, badge: BADGE, explainKey: 'projectMap.layer.config.explain' },
  util: { labelKey: 'projectMap.layer.util', where: 'src/utils', bar: DATA, badge: BADGE, explainKey: 'projectMap.layer.util.explain' },
  script: { labelKey: 'projectMap.layer.script', where: 'src/scripts, src/seeds', bar: DATA, badge: BADGE, explainKey: 'projectMap.layer.script.explain' }
};

/** Phương thức HTTP: GET viền, còn lại (ghi dữ liệu) nền đen. */
export const METHOD_STYLES: Record<string, string> = {
  GET: 'border border-neutral-400 text-neutral-700',
  POST: 'bg-neutral-900 text-white',
  PUT: 'bg-neutral-900 text-white',
  PATCH: 'bg-neutral-900 text-white',
  DELETE: 'bg-neutral-900 text-white'
};
