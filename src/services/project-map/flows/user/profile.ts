// Tác dụng: Luồng "Hồ sơ cá nhân" trên sơ đồ: xem / sửa thông tin cá nhân và bật / tắt đồng ý cho hệ thống
//   xử lý CV. Mỗi bước có mô tả làm gì, làm thế nào.
import { FeatureFlowSpec } from '../../flow-spec';
import { apiClient, controller, model, page, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'profile',
  title: 'Hồ sơ cá nhân',
  group: 'USER',
  summary:
    'Trang /profile: người dùng xem và sửa thông tin cá nhân (họ tên, ảnh, cấp độ hiện tại, GitHub, LinkedIn, giới thiệu) và bật / tắt "đồng ý xử lý CV". Chưa bật đồng ý thì không tải CV lên được.',
  children: [
    page('Trang hồ sơ', 'pages/ProfilePage.tsx', {
      symbols: ['ProfilePage'],
      does: 'Màn hình /profile: tải hồ sơ từ server, cho sửa các trường thông tin, lưu lại, và có công tắc đồng ý xử lý CV.',
      how: [
        'Khi mở trang gọi `getProfile()` rồi đổ dữ liệu vào form (react-hook-form).',
        'Bấm lưu gọi `updateProfile`; thành công thì cập nhật user trong `useAuthStore` để Header hiện tên mới.',
        'Công tắc đồng ý CV gọi `setCvConsent(true/false)` và hiện lỗi riêng nếu thất bại.'
      ],
      children: [
        apiClient('Gọi API hồ sơ', 'auth/apiClient.ts', {
          symbols: ['getProfile', 'updateProfile', 'setCvConsent'],
          does: 'Ba hàm gọi backend: lấy hồ sơ (GET /profile), sửa hồ sơ (PATCH /profile), bật / tắt đồng ý CV (POST /profile/cv-consent).',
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
    })
  ]
};
