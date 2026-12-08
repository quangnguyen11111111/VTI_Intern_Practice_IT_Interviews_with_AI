// Tác dụng: Luồng "Khởi động server & app Express" trên sơ đồ: server.ts (env, MongoDB, DI, job, outbox, tắt êm)
//   và app.ts (chuỗi middleware chung, gắn route /api/v1, xử lý lỗi), cùng logger có cấu trúc.
import { FeatureFlowSpec } from '../../flow-types';
import { config, infra, middleware, util } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'startup',
  title: 'Khởi động server & app Express',
  group: 'SYSTEM',
  summary:
    'Điều gì xảy ra khi chạy `npm run dev` / `npm start`: đọc và kiểm tra biến môi trường, kết nối MongoDB (bắt buộc Replica Set vì dùng transaction), đăng ký dependency injection, khởi động job nền (Agenda) và Outbox dispatcher, rồi dựng app Express với chuỗi middleware chung và gắn mọi API dưới `/api/v1`. Đọc chức năng này đầu tiên nếu muốn biết một request đi vào hệ thống thế nào.',
  children: [
    config('Điểm vào runtime', 'server.ts', {
      does: 'File chạy đầu tiên: chuẩn bị mọi thứ theo đúng thứ tự rồi mở cổng nhận request; nhận tín hiệu tắt thì dừng êm (không cắt ngang việc đang làm).',
      how: [
        'Đọc env → kết nối MongoDB.',
        'Lấy `AgendaJobScheduler` từ DI, đăng ký 3 handler job (`GENERATE_QUESTIONS`, `EVALUATE_ANSWERS`, `TAXONOMY_PROPOSAL_SCAN`), lên lịch quét kỹ năng mỗi 24 giờ, khởi động Agenda.',
        'Khởi động `OutboxDispatcher`, rồi `createApp()` và lắng nghe cổng `PORT`.',
        'Nhận SIGTERM / SIGINT: ngừng nhận request mới, dừng dispatcher và Agenda, đóng kết nối rồi mới thoát.'
      ],
      children: [
        config('Đọc & validate env', 'config/env.ts', {
          symbols: ['getEnv'],
          does: 'Đọc toàn bộ biến môi trường một lần, kiểm tra bằng zod (thiếu / sai kiểu thì không cho khởi động), trả về object có kiểu `AppEnv`.',
          how: [
            'Mỗi biến có giá trị mặc định và giới hạn hợp lệ (VD: hạn mức, timeout, model Gemini theo loại request).',
            'Code khác gọi `getEnv()` thay vì đọc biến môi trường trực tiếp.'
          ],
          note: 'Nơi duy nhất được phép đọc biến môi trường trực tiếp (test `runtime-env-boundary` kiểm tra). Danh sách biến xem `backend/.env.example`.'
        }),
        config('Kết nối MongoDB', 'config/database.ts', {
          symbols: ['connectDatabase'],
          does: 'Kết nối MongoDB bằng Mongoose; ở production tắt tự tạo index / collection để không làm chậm lúc khởi động.',
          note: 'MongoDB phải chạy dạng Replica Set: các thao tác quan trọng (tạo phiên, trả lời lượt, chấm điểm…) đều dùng transaction.'
        }),
        config('Container DI (tsyringe)', 'config/di.ts', {
          does: 'Nơi "lắp ráp" ứng dụng: đăng ký mỗi repository / service vào container theo tên (token), để các class nhận phụ thuộc qua constructor thay vì tự `new`.',
          how: [
            'Repository / service đăng ký theo token chuỗi, VD `IRoleRepository`, `IAiProvider`.',
            'Chọn AI provider: môi trường test → Mock; `AI_PROVIDER=ollama` → Ollama; mặc định → Gemini.',
            'Chọn STT provider theo `STT_PROVIDER`; scheduler, outbox, processor, event bus là singleton (một bản dùng chung).'
          ],
          note: 'Thêm service mới mà quên đăng ký ở đây thì lúc chạy sẽ báo lỗi không resolve được token.'
        }),
        infra('Scheduler Agenda', 'infrastructure/jobs/AgendaJobScheduler.ts', {
          symbols: ['registerHandler', 'scheduleRecurring', 'start'],
          does: 'Bọc thư viện Agenda (hàng đợi job lưu trong MongoDB): gắn tên job với handler, lên lịch job lặp, bắt đầu chạy.',
          note: 'Có 3 job: `GENERATE_QUESTIONS`, `EVALUATE_ANSWERS` (từ Outbox) và `TAXONOMY_PROPOSAL_SCAN` (mỗi 24 giờ).'
        }),
        infra('Outbox dispatcher', 'infrastructure/jobs/OutboxDispatcher.ts', {
          symbols: ['start'],
          does: 'Bật vòng lặp mỗi giây chuyển sự kiện từ bảng Outbox sang job Agenda (chi tiết ở chức năng "Outbox & job nền").'
        })
      ]
    }),
    config('Dựng app Express', 'app.ts', {
      symbols: ['createApp'],
      does: 'Tạo ứng dụng Express với chuỗi middleware chung mà MỌI request đều đi qua, theo đúng thứ tự, rồi gắn API và trang React đã build.',
      how: [
        'Thứ tự: gán requestId → log HTTP → helmet (header bảo mật, CSP cho phép Google Sign-In) → CORS theo danh sách cho phép → chặn Content-Type lạ → đọc body (giới hạn kích thước).',
        '`/health` để kiểm tra server sống; `/api/v1/*` → router; API không tồn tại → 404 JSON.',
        'Các đường dẫn khác trả trang React trong `client/dist` (SPA fallback); cuối cùng là bộ xử lý lỗi chung.'
      ],
      children: [
        middleware('Gán requestId', 'middlewares/request-context.middleware.ts', {
          symbols: ['requestContext'],
          does: 'Gắn cho mỗi request một mã `requestId` (dùng trong log, audit, chống trùng) để lần theo một request qua mọi tầng.'
        }),
        middleware('Log HTTP (không log query)', 'middlewares/http-logger.middleware.ts', {
          symbols: ['httpLogger'],
          does: 'Ghi log mỗi request (phương thức, đường dẫn, mã trả về, thời gian); id trong đường dẫn thay bằng `:parameter`, không ghi query string.',
          note: 'Không ghi query để tránh lộ dữ liệu nhạy cảm (token, email…) vào log.'
        }),
        middleware('Chặn Content-Type lạ', 'middlewares/content-type.middleware.ts', {
          symbols: ['enforceContentType'],
          does: 'Request có body thì chỉ chấp nhận JSON, form urlencoded hoặc multipart; loại khác bị từ chối ngay.'
        }),
        config('Gắn router con vào /api/v1', 'routes/index.ts', {
          does: 'Danh sách mọi nhóm API và tiền tố (`/auth`, `/intake`, `/interviews`, `/admin/*`…). Muốn biết một URL do file route nào xử lý thì xem đây.'
        }),
        middleware('Chuẩn hoá lỗi thành JSON', 'middlewares/error.middleware.ts', {
          symbols: ['globalErrorHandler'],
          does: 'Bắt mọi lỗi chưa xử lý và trả JSON thống nhất `{ success: false, message, code }` với mã HTTP phù hợp.',
          how: [
            '`AppError` (lỗi nghiệp vụ do code ném) → dùng đúng mã và `code` của nó.',
            'Lỗi zod, lỗi multer (file quá lớn…), JSON sai cú pháp → đổi thành 400 / 413 / 415 tương ứng.',
            'Lỗi lạ → 500 với thông báo chung, không lộ chi tiết nội bộ.'
          ],
          note: 'Vì vậy controller / service chỉ cần `throw new AppError(message, status, code)`, không tự viết `res.status(...)` cho lỗi.'
        })
      ]
    }),
    util('Logger có cấu trúc', 'infrastructure/logging/logger.ts', {
      symbols: ['createLogger', 'logger'],
      does: 'Ghi log dạng "tên sự kiện + dữ liệu đi kèm đã lọc" thay vì câu tự do; dữ liệu nhạy cảm bị loại trước khi ghi.',
      note: 'Quy ước bắt buộc: không log nội dung prompt / CV / câu trả lời thô, chỉ log độ dài và hash. Có test canary kiểm tra rò rỉ.'
    })
  ]
};
