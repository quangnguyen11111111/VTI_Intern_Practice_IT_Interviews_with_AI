// Tác dụng: Nhãn tiếng Việt, giải thích cho người mới ("tầng này là gì") và kiểu (lớp Tailwind tĩnh, chỉ đen - trắng -
//   xám) cho từng tầng kiến trúc trên sơ đồ luồng: độ đậm của vạch trái giảm dần từ giao diện → API → xử lý → dữ liệu.
import type { FlowLayer } from './types';

export interface LayerStyle {
  label: string;
  /** Nơi nằm trong dự án, hiện ở chú giải. */
  where: string;
  /** Vạch bên trái ô + chấm chú giải (độ đậm theo tầng). */
  bar: string;
  /** Huy hiệu nhãn tầng. */
  badge: string;
  /** Giải thích cho người mới: tầng này là gì, làm nhiệm vụ gì. */
  explain: string;
}

const BADGE = 'border border-neutral-300 bg-white text-neutral-700';

// 4 mức xám: giao diện (đậm nhất) → nhận request → xử lý nghiệp vụ → dữ liệu / hạ tầng (nhạt nhất).
const CLIENT = 'bg-neutral-900';
const REQUEST = 'bg-neutral-600';
const LOGIC = 'bg-neutral-400';
const DATA = 'bg-neutral-300';

export const LAYER_STYLES: Record<FlowLayer, LayerStyle> = {
  group: { label: 'Nhánh', where: 'Nhóm bước', bar: 'bg-transparent', badge: BADGE, explain: 'Không phải file: chỉ là tên gom các bước liên quan lại cho dễ đọc. Mở ra để xem các bước bên trong.' },
  page: { label: 'Trang', where: 'client/src/pages', bar: CLIENT, badge: BADGE, explain: 'Một màn hình của ứng dụng React, gắn với một đường dẫn URL trong App.tsx. Trang ghép các component lại và là điểm người dùng bắt đầu thao tác.' },
  component: { label: 'Component', where: 'client/src/features', bar: CLIENT, badge: BADGE, explain: 'Một mảnh giao diện React (form, thẻ, nút…) dùng trong trang. Nhận dữ liệu qua props và báo sự kiện người dùng lên trên.' },
  hook: { label: 'Hook', where: 'client/src/features', bar: CLIENT, badge: BADGE, explain: 'Hàm React tên bắt đầu bằng "use", giữ trạng thái và logic (gọi API, đếm giờ…) để component chỉ lo phần hiển thị.' },
  'api-client': { label: 'API client', where: 'client/src/services/api', bar: CLIENT, badge: BADGE, explain: 'Hàm phía trình duyệt gửi HTTP request tới backend (/api/v1/…). Tự gắn token đăng nhập và đổi lỗi thành thông báo dễ hiểu.' },
  route: { label: 'Route', where: 'src/routes', bar: REQUEST, badge: BADGE, explain: 'Cửa vào của backend: khai báo phương thức + đường dẫn API và thứ tự các middleware, validator, controller sẽ xử lý request.' },
  middleware: { label: 'Middleware', where: 'src/middlewares', bar: REQUEST, badge: BADGE, explain: 'Bước kiểm tra chạy TRƯỚC controller: đã đăng nhập chưa, có quyền không, có vượt giới hạn tần suất / hạn mức không. Sai thì chặn luôn.' },
  validator: { label: 'Validator', where: 'src/validators', bar: REQUEST, badge: BADGE, explain: 'Schema zod kiểm tra dữ liệu gửi lên (body, query, params) đúng kiểu và đủ trường. Sai thì trả lỗi 400, không vào controller.' },
  controller: { label: 'Controller', where: 'src/controllers', bar: REQUEST, badge: BADGE, explain: 'Nhận request đã qua kiểm tra, lấy dữ liệu cần thiết, gọi service xử lý rồi trả JSON {success, message, data}. Không chứa logic nghiệp vụ.' },
  service: { label: 'Service', where: 'src/services', bar: LOGIC, badge: BADGE, explain: 'Nơi chứa logic nghiệp vụ chính: tính toán, ra quyết định, phối hợp nhiều repository / model / AI. Phần lớn "bộ não" của dự án nằm ở đây.' },
  domain: { label: 'Domain', where: 'src/domain', bar: LOGIC, badge: BADGE, explain: 'Quy tắc lõi không phụ thuộc web: hằng số, máy trạng thái của phiên phỏng vấn, kiểu dữ liệu dùng chung giữa các service.' },
  ai: { label: 'AI / prompt', where: 'src/services/ai', bar: LOGIC, badge: BADGE, explain: 'Phần làm việc với AI: dựng prompt, gọi Gemini / Ollama, kiểm tra và làm sạch kết quả AI trả về trước khi dùng.' },
  job: { label: 'Job nền', where: 'src/domain/jobs', bar: LOGIC, badge: BADGE, explain: 'Công việc chạy nền theo lịch hoặc theo hàng đợi, không chờ người dùng (VD: xử lý outbox, đề xuất kỹ năng mới mỗi 24h).' },
  repository: { label: 'Repository', where: 'src/repositories', bar: DATA, badge: BADGE, explain: 'Lớp đọc / ghi MongoDB cho một loại dữ liệu. Service gọi repository thay vì gọi thẳng model để dễ test và thay đổi.' },
  model: { label: 'Model (Mongo)', where: 'src/models', bar: DATA, badge: BADGE, explain: 'Định nghĩa cấu trúc một collection MongoDB bằng Mongoose: các trường, kiểu, index. Là "hình dạng" dữ liệu được lưu.' },
  infra: { label: 'Hạ tầng', where: 'src/infrastructure', bar: DATA, badge: BADGE, explain: 'Hạ tầng kỹ thuật dùng chung: worker, hàng đợi, kết nối dịch vụ ngoài, cơ chế thử lại.' },
  config: { label: 'Cấu hình', where: 'src/config, server.ts, app.ts', bar: DATA, badge: BADGE, explain: 'Cấu hình khi khởi động: đọc biến môi trường, kết nối database, đăng ký dependency injection, gắn các route.' },
  util: { label: 'Tiện ích', where: 'src/utils', bar: DATA, badge: BADGE, explain: 'Hàm tiện ích nhỏ dùng lại nhiều nơi (tạo token, băm, định dạng…).' },
  script: { label: 'Script', where: 'src/scripts, src/seeds', bar: DATA, badge: BADGE, explain: 'Lệnh chạy tay bằng npm run (seed dữ liệu, sinh báo cáo, sinh sơ đồ…), không chạy trong lúc app phục vụ người dùng.' }
};

/** Phương thức HTTP: GET viền, còn lại (ghi dữ liệu) nền đen. */
export const METHOD_STYLES: Record<string, string> = {
  GET: 'border border-neutral-400 text-neutral-700',
  POST: 'bg-neutral-900 text-white',
  PUT: 'bg-neutral-900 text-white',
  PATCH: 'bg-neutral-900 text-white',
  DELETE: 'bg-neutral-900 text-white'
};
