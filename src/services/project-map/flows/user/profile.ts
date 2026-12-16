// Tác dụng: Luồng "Hồ sơ cá nhân" trên sơ đồ: xem / sửa thông tin cá nhân, bật / tắt đồng ý cho hệ thống
//   xử lý CV và trang Chính sách quyền riêng tư mà lời đồng ý dẫn tới. Mỗi bước có mô tả làm gì, làm thế nào.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, controller, model, page, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'profile',
  title: 'Hồ sơ cá nhân',
  group: 'USER',
  summary:
    'Trang /profile: người dùng xem và sửa thông tin cá nhân (họ tên, ảnh, cấp độ hiện tại, GitHub, LinkedIn, giới thiệu), bật / tắt "đồng ý xử lý CV" và xoá hẳn tài khoản. Chưa bật đồng ý thì không tải CV lên được. Lời đồng ý dẫn tới trang /privacy (chính sách quyền riêng tư).',
  children: [
    page('Trang hồ sơ', 'pages/ProfilePage.tsx', {
      symbols: ['ProfilePage'],
      does: 'Màn hình /profile: tải hồ sơ từ server, cho sửa các trường thông tin, lưu lại, và có công tắc đồng ý xử lý CV.',
      how: [
        'Khi mở trang gọi `getProfile()` rồi đổ dữ liệu vào form (react-hook-form).',
        'Bấm lưu gọi `updateProfile`; thành công thì cập nhật user trong `useAuthStore` để Header hiện tên mới.',
        'Công tắc đồng ý CV gọi `setCvConsent(true/false)` và hiện lỗi riêng nếu thất bại.',
        'Khối "Xoá tài khoản" (`DeleteAccountSection`): nhập mật khẩu hoặc gõ "XOA TAI KHOAN", gọi `deleteAccount`, xong thì xoá phiên trên trình duyệt và về /login.'
      ],
      children: [
        apiClient('Gọi API hồ sơ', 'auth/apiClient.ts', {
          symbols: ['getProfile', 'updateProfile', 'setCvConsent', 'deleteAccount'],
          does: 'Bốn hàm gọi backend: lấy hồ sơ (GET /profile), sửa hồ sơ (PATCH /profile), bật / tắt đồng ý CV (POST /profile/cv-consent), xoá tài khoản (DELETE /profile).',
          children: [
            route('profile.route.ts', '/profile', 'GET', '/', {
              does: 'Cửa vào xem hồ sơ của chính người đang đăng nhập (bắt buộc `authenticate`).',
              children: [
                controller('Xem hồ sơ', 'controllers/profile.controller.ts', {
                  symbols: ['getProfileHandler'],
                  does: 'Lấy id từ `req.user`, gọi `getCurrentProfile` và trả hồ sơ (không có mật khẩu, token).'
                })
              ]
            }),
            route('profile.route.ts', '/profile', 'PATCH', '/', {
              does: 'Cửa vào sửa hồ sơ: kiểm tra body rồi gọi handler.',
              children: [
                validator('Kiểm tra body', 'validators/profile.validator.ts', {
                  symbols: ['updateProfileSchema'],
                  does: 'Chỉ cho sửa: họ tên (2–100 ký tự), ảnh đại diện, cấp độ, GitHub, LinkedIn (URL http/https), giới thiệu (≤ 500 ký tự).',
                  how: [
                    'Mọi trường đều không bắt buộc: gửi trường nào sửa trường đó.',
                    'Gửi chuỗi rỗng cho URL / cấp độ / giới thiệu nghĩa là xoá (chuyển thành `null`).',
                    'Không có trường email, vai trò, mật khẩu: người dùng không tự đổi được qua API này.'
                  ]
                }),
                controller('Sửa hồ sơ', 'controllers/profile.controller.ts', {
                  symbols: ['updateProfileHandler'],
                  does: 'Gọi `updateCurrentProfile(userId, body)` và trả hồ sơ sau khi sửa.'
                })
              ]
            }),
            route('profile.route.ts', '/profile', 'DELETE', '/', {
              does: 'Cửa vào xoá hẳn tài khoản của chính người đang đăng nhập (M3). Body `{ password?, confirmation? }`, trường lạ bị từ chối.',
              children: [
                validator('Kiểm tra body', 'validators/profile.validator.ts', {
                  symbols: ['deleteAccountSchema'],
                  does: 'Chỉ nhận `password` (≤ 128 ký tự) và `confirmation` (≤ 40 ký tự); trường nào bắt buộc do service quyết định.'
                }),
                controller('Xoá tài khoản', 'controllers/profile.controller.ts', {
                  symbols: ['deleteAccountHandler'],
                  does: 'Gọi `deleteAccount(userId, body)`, trả số bản ghi đã xoá theo từng loại dữ liệu.'
                }),
                service('Xoá tài khoản và mọi dữ liệu liên quan', 'services/auth/account-deletion.ts', {
                  symbols: ['deleteAccount', 'ACCOUNT_DELETION_CONFIRMATION'],
                  does: 'Xác nhận lại danh tính rồi xoá trong MỘT transaction toàn bộ dữ liệu của người đó và tài khoản; lỗi giữa chừng thì không mất gì.',
                  how: [
                    'Tài khoản có mật khẩu: so mật khẩu bằng bcrypt, sai → 400 `ACCOUNT_DELETE_PASSWORD_INVALID`. Tài khoản chỉ Google: phải gõ đúng "XOA TAI KHOAN".',
                    'Xoá: phiên phỏng vấn và mọi thứ gắn với phiên (câu hỏi, bản nộp, kết quả chấm, outbox, thao tác nền, lượt dùng AI, sổ quota) → CV, JD, báo cáo Fit (gồm CV theo JD) → hạn mức ngày → refresh token, OTP → tài khoản.',
                    'Log chỉ ghi tổng số bản ghi đã xoá và hash của id, không ghi email.'
                  ],
                  note: 'Token truy cập cũ hết dùng được ngay vì `authenticate` không còn tìm thấy tài khoản.'
                })
              ]
            }),
            route('profile.route.ts', '/profile', 'POST', '/cv-consent', {
              does: 'Cửa vào bật / tắt đồng ý xử lý CV, body `{ granted: true | false }`.',
              children: [
                controller('Đồng ý xử lý CV', 'controllers/profile.controller.ts', {
                  symbols: ['setCvConsentHandler'],
                  does: 'Gọi `setCvConsent(userId, granted)` và trả thông báo "đã ghi nhận" hoặc "đã thu hồi" đồng ý.'
                })
              ]
            })
          ]
        })
      ]
    }),
    service('Nghiệp vụ hồ sơ', 'services/auth/ProfileService.ts', {
      symbols: ['getCurrentProfile', 'updateCurrentProfile', 'setCvConsent'],
      does: 'Đọc / ghi hồ sơ trong collection `users`, chỉ với tài khoản đang ACTIVE, và trả về bản "an toàn" không có dữ liệu nhạy cảm.',
      how: [
        '`getCurrentProfile`: tìm user theo id và `status = ACTIVE`; không có → 401.',
        '`updateCurrentProfile`: `findOneAndUpdate` với `$set` đúng các trường đã qua validator, bật `runValidators` để Mongoose kiểm tra lại.',
        '`setCvConsent`: đặt `cvConsentAt` = thời điểm hiện tại khi đồng ý, `null` khi thu hồi.',
        'Cả ba đều trả kết quả qua `toSafeProfile` (bỏ `passwordHash`, liên kết Google…).'
      ],
      note: '`cvConsentAt` được kiểm tra ở `intake.controller.ts` (`createCandidateProfile`): chưa đồng ý thì tải CV bị chặn với lỗi 403 `CV_CONSENT_REQUIRED`.',
      children: [
        model('Tài khoản', 'models/user.model.ts', {
          does: 'Collection `users`: ngoài thông tin đăng nhập còn chứa các trường hồ sơ và mốc `cvConsentAt`.'
        })
      ]
    }),
    page('Trang chính sách quyền riêng tư', 'pages/PrivacyPolicyPage.tsx', {
      symbols: ['PrivacyPolicyPage', 'PRIVACY_POLICY_VERSION'],
      does: 'Trang /privacy, ai cũng xem được: hệ thống thu thập dữ liệu gì, dùng làm gì, gửi cho bên thứ ba nào (Gemini, Cloud TTS…), giữ bao lâu, người dùng có quyền gì.',
      how: [
        'Nội dung song ngữ ở `i18n/messages/privacy.ts`; trang chỉ lặp qua danh sách 7 mục.',
        'Được dẫn tới từ: ô đồng ý xử lý CV (bước 2, mở tab mới), khối đồng ý ở trang Hồ sơ, hộp đồng ý bật micro, trang đăng ký, chân trang.'
      ],
      note: 'Không gọi API. Đổi cách hệ thống xử lý dữ liệu thì phải sửa nội dung trang và tăng `PRIVACY_POLICY_VERSION`.'
    })
  ]
};
