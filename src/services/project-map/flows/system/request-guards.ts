// Tác dụng: Luồng "Chuỗi bảo vệ request" trên sơ đồ: các middleware dùng chung đặt trước controller (xác thực, phân quyền,
//   chủ sở hữu, validate, giới hạn tần suất, hạn mức ngày), cách xử lý lỗi thống nhất và audit log.
import { FeatureFlowSpec } from '../../flow-types';
import { group, middleware, model, repository, service, util } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'request-guards',
  title: 'Chuỗi bảo vệ request',
  group: 'SYSTEM',
  summary:
    'Các "trạm gác" dùng lại ở hầu hết API. Một route thường xếp chúng theo thứ tự: `authenticate` (là ai?) → `authorize` (vai trò được phép?) → `requireOwnership` (tài nguyên của chính mình?) → `validate` (dữ liệu đúng khuôn?) → giới hạn tần suất / hạn mức → controller. Trạm nào thất bại thì request dừng ngay và lỗi được trả về theo một định dạng JSON chung. Các thao tác ghi quan trọng của admin còn được ghi audit log.',
  children: [
    middleware('Xác thực JWT, phân quyền', 'middlewares/auth.middleware.ts', {
      symbols: ['authenticate', 'authorize', 'requireAdmin'],
      does: 'Trạm 1 + 2: xác định người gọi từ access token (gắn vào `req.user`) và kiểm tra vai trò có nằm trong danh sách được phép.',
      how: [
        '`authenticate`: thiếu / sai token → 401; tài khoản bị khoá → 403; `credentialVersion` lệch (đã đổi mật khẩu) → 401.',
        '`authorize("CANDIDATE", "INTERVIEWER")`, `requireAdmin` = `authorize("ADMIN")`: sai vai trò → 403.'
      ],
      note: 'Chi tiết cách cấp và làm mới token xem chức năng "Tài khoản & đăng nhập".'
    }),
    middleware('Chỉ chủ sở hữu tài nguyên', 'middlewares/ownership.middleware.ts', {
      symbols: ['requireOwnership'],
      does: 'Trạm 3: đọc tài nguyên (VD phiên phỏng vấn) theo id trên URL, chỉ cho đi tiếp nếu nó thuộc về người gọi; gắn sẵn tài nguyên vào `req`.',
      how: [
        'Hàm `resolveOwner` chạy phía server trả về chủ sở hữu thật (không tin dữ liệu client gửi).',
        'Không tồn tại hoặc của người khác → 404 (mặc định), nên người ngoài không đoán được id nào có thật.'
      ]
    }),
    middleware('Validate body / query / params', 'middlewares/validate.middleware.ts', {
      symbols: ['validate'],
      does: 'Trạm 4: kiểm tra `body`, `query`, `params` (và header nếu có) bằng schema zod trong `validators/`; sai thì 400 kèm lỗi từng trường.',
      note: 'Dữ liệu sau khi qua `validate` đã được chuẩn hoá (trim, chữ thường…) và thay vào `req`, controller dùng thẳng.'
    }),
    middleware('Giới hạn tần suất', 'middlewares/rate-limit.middleware.ts', {
      symbols: ['RateLimitMiddleware'],
      does: 'Trạm 5a: mỗi khoá (IP hoặc người dùng) chỉ được gọi một số lần trong một khoảng thời gian; vượt → 429. Mỗi loại API có giới hạn riêng lấy từ env.',
      how: [
        'Tạo bằng `RateLimitMiddleware.create({ keyPrefix, limit, windowMs, keyGenerator })`.',
        'Đếm theo "cửa sổ cố định": thời gian chia thành từng khung `windowMs`, mỗi khung một bộ đếm.'
      ],
      children: [
        repository('Đếm nguyên tử bằng upsert', 'repositories/api-rate-limit.repository.ts', {
          symbols: ['ApiRateLimitRepository'],
          does: 'Tăng bộ đếm của (khoá, khung thời gian) bằng một lệnh upsert duy nhất, có unique index, nên nhiều request đồng thời vẫn đếm đúng.',
          note: 'Lưu trong MongoDB (không phải RAM) để nhiều server cùng chia sẻ một bộ đếm.'
        })
      ]
    }),
    middleware('Hạn mức phiên phỏng vấn / ngày', 'middlewares/interview-quota.middleware.ts', {
      symbols: ['InterviewQuotaMiddleware'],
      does: 'Trạm 5b (chỉ ở API sinh câu hỏi): mỗi người chỉ được một số phiên mỗi ngày; giữ suất trước, chốt khi thành công, trả lại khi thất bại.',
      children: [
        service('Saga giữ chỗ → xác nhận → hoàn lại', 'services/quota/InterviewQuotaService.ts', {
          symbols: ['reserve', 'commit', 'release'],
          does: 'Ba bước của "saga" hạn mức: `reserve` giữ một suất (hết suất thì chặn), `commit` chốt khi việc thành công, `release` trả lại khi việc thất bại.',
          note: 'Giữ chỗ trước thay vì trừ thẳng để request lỗi không làm người dùng mất suất; gửi lại cùng khoá chống trùng thì không trừ thêm.'
        }),
        model('Sổ cái hạn mức', 'models/user-quota-ledger.model.ts', {
          symbols: ['UserQuotaLedgerModel'],
          does: 'Collection ghi từng lần giữ / chốt / trả suất (trạng thái RESERVED → SETTLED hoặc RELEASED) kèm lượng token đã dùng.'
        })
      ]
    }),
    group(
      'Xử lý lỗi',
      [
        util('Lớp lỗi ứng dụng', 'utils/AppError.ts', {
          symbols: ['AppError'],
          does: 'Lỗi "có chủ đích" của dự án: `new AppError(message, statusCode, code)`. Code nghiệp vụ ném lỗi này khi gặp tình huống không hợp lệ.',
          note: '`code` (VD `FIT_NOT_ACKNOWLEDGED`) là thứ client dùng để quyết định hiển thị gì, nên đặt tên rõ và không đổi tuỳ tiện.'
        }),
        util('Bọc handler async', 'utils/catch-async.ts', {
          symbols: ['catchAsync'],
          does: 'Bọc handler async để lỗi ném ra (hoặc Promise bị reject) được chuyển cho `next(error)`, tức là tới bộ xử lý lỗi chung.'
        }),
        middleware('Định dạng {success:false, message, code}', 'middlewares/error.middleware.ts', {
          symbols: ['globalErrorHandler'],
          does: 'Trạm cuối: đổi mọi loại lỗi (AppError, zod, multer, JSON hỏng…) thành JSON thống nhất với mã HTTP và `code` tương ứng; lỗi lạ → 500 chung chung.'
        })
      ],
      { does: 'Cách lỗi đi từ chỗ phát sinh tới client: ném `AppError` → `catchAsync` chuyển tiếp → `globalErrorHandler` trả JSON.' }
    ),
    group(
      'Audit log',
      [
        service('Ghi thao tác + audit trong một transaction', 'services/audit/audited-mutation.ts', {
          symbols: ['runAuditedMutation'],
          does: 'Dùng cho thao tác ghi của admin: thay đổi dữ liệu và dòng audit nằm trong cùng transaction, cái này thất bại thì cái kia cũng huỷ.',
          note: 'Cùng `requestId` + hành động đã có audit → 409 `AUDIT_REPLAY`, chống chạy lại một request.'
        }),
        service('Ghi nhật ký kiểm toán', 'services/audit/AuditService.ts', {
          symbols: ['AuditService'],
          does: 'Ghi một dòng nhật ký: ai làm, hành động gì, trên tài nguyên nào, kết quả, `requestId`.'
        })
      ],
      { does: 'Mọi thao tác ghi quan trọng (khoá tài khoản, sửa câu hỏi, cây kỹ năng, danh mục…) đều để lại dấu vết.' }
    )
  ]
};
