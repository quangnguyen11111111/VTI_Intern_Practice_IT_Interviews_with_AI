// Tác dụng: Luồng "Admin: quản lý người dùng" trên sơ đồ: trang /admin/users xem danh sách tài khoản (tìm kiếm,
//   lọc, phân trang), khoá / mở khoá có hộp thoại xác nhận và ghi audit log trong cùng transaction.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, hook, model, page, repository, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'admin-users',
  title: 'Admin: quản lý người dùng',
  group: 'ADMIN',
  summary:
    'Trang /admin/users (chỉ ADMIN): xem danh sách tài khoản, tìm theo tên / email, lọc theo trạng thái, phân trang; khoá hoặc mở khoá tài khoản. Khoá là đăng xuất người đó khỏi mọi thiết bị ngay lập tức, và mọi thao tác đều được ghi audit log.',
  children: [
    page('Trang /admin/users', 'pages/AdminUsersPage.tsx', {
      symbols: ['AdminUsersPage'],
      does: 'Màn hình quản lý người dùng: thanh lọc, bảng tài khoản, phân trang, thông báo thành công / lỗi, hộp thoại xác nhận.',
      children: [
        component('Bộ lọc', 'features/AdminUsers/AdminUserFilters.tsx', {
          symbols: ['AdminUserFilters'],
          does: 'Ô tìm kiếm (tên / email) và ô chọn trạng thái ACTIVE / LOCKED.'
        }),
        component('Bảng người dùng', 'features/AdminUsers/AdminUserTable.tsx', {
          symbols: ['AdminUserTable'],
          does: 'Bảng tài khoản (tên, email, vai trò, trạng thái, ngày tạo) với nút Khoá hoặc Mở khoá tuỳ trạng thái; dòng đang xử lý hiện vòng quay.'
        }),
        component('Xác nhận khoá / mở khoá', 'features/AdminUsers/ConfirmActionModal.tsx', {
          symbols: ['ConfirmActionModal'],
          does: 'Hộp thoại "Bạn chắc chắn muốn khoá / mở khoá tài khoản X?" để tránh bấm nhầm.'
        }),
        hook('Tải danh sách, khoá / mở khoá', 'features/AdminUsers/useAdminUsers.ts', {
          symbols: ['useAdminUsers'],
          does: 'Giữ trạng thái trang (danh sách, trang hiện tại, ô tìm kiếm, lọc), tải lại khi đổi lọc, gọi API khoá / mở khoá rồi cập nhật dòng tương ứng.',
          how: [
            'Ô tìm kiếm được "chờ ngừng gõ" (debounce) rồi mới gọi API, đỡ gửi request liên tục.',
            'Đổi từ khoá / trạng thái thì quay về trang 1.',
            'Khoá / mở khoá xong thay dòng đó bằng dữ liệu server trả về và hiện thông báo.'
          ],
          children: [
            apiClient('API người dùng', 'services/api/adminUserApi.ts', {
              symbols: ['getUsers', 'lockUser', 'unlockUser'],
              does: 'Ba hàm: lấy danh sách (GET /admin/users), khoá (PATCH …/lock), mở khoá (PATCH …/unlock).',
              children: [
                route('admin-user.route.ts', '/admin', 'GET', '/users', {
                  does: 'Cửa vào danh sách người dùng. Mọi route trong file này đều qua `authenticate` + `requireAdmin`.',
                  children: [
                    validator('Kiểm tra query', 'validators/admin.validator.ts', {
                      symbols: ['adminUserListSchema'],
                      does: 'Chỉ cho các tham số `page`, `limit`, `search`, `status` hợp lệ; tham số lạ bị từ chối 400.'
                    }),
                    controller('Danh sách', 'controllers/admin-user.controller.ts', {
                      symbols: ['getUsers'],
                      does: 'Đọc trang (mặc định 1), số dòng (mặc định 10), từ khoá, trạng thái; gọi `adminUserService.getUsers` và trả kết quả.'
                    })
                  ]
                }),
                route('admin-user.route.ts', '/admin', 'PATCH', '/users/:id/lock', {
                  does: 'Cửa vào khoá một tài khoản.',
                  children: [
                    controller('Khoá', 'controllers/admin-user.controller.ts', {
                      symbols: ['lockUser'],
                      does: 'Kiểm tra có id người cần khoá và id admin đang thao tác, gọi `adminUserService.lockUser(id, adminId, requestId)`.'
                    })
                  ]
                }),
                route('admin-user.route.ts', '/admin', 'PATCH', '/users/:id/unlock', {
                  does: 'Cửa vào mở khoá một tài khoản.',
                  children: [
                    controller('Mở khoá', 'controllers/admin-user.controller.ts', {
                      symbols: ['unlockUser'],
                      does: 'Tương tự khoá: gọi `adminUserService.unlockUser(id, adminId, requestId)`.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    }),
    service('Nghiệp vụ quản lý người dùng', 'services/admin/AdminUserService.ts', {
      symbols: ['getUsers', 'lockUser', 'unlockUser'],
      does: 'Logic quản lý tài khoản: tìm kiếm có phân trang, khoá (đăng xuất mọi nơi) và mở khoá, tất cả thao tác ghi đều kèm audit log.',
      how: [
        '`getUsers`: trang ≥ 1, mỗi trang 1–100 dòng; từ khoá tìm gần đúng trong tên và email; lọc trạng thái nếu có.',
        '`lockUser`: admin không được tự khoá mình (400); đã khoá rồi thì thôi; đặt LOCKED, tăng `credentialVersion` (token cũ hết hiệu lực) và thu hồi mọi refresh token.',
        '`unlockUser`: đặt lại ACTIVE; người dùng phải đăng nhập lại vì token cũ đã bị thu hồi lúc khoá.'
      ],
      children: [
        repository('Truy vấn danh sách', 'repositories/user.repository.ts', {
          symbols: ['UserRepository'],
          does: 'Đọc / ghi collection `users`; có hàm riêng cho danh sách admin (lọc, sắp xếp, phân trang, đếm tổng).'
        }),
        service('Ghi audit log trong transaction', 'services/audit/audited-mutation.ts', {
          symbols: ['runAuditedMutation'],
          does: 'Bọc "thao tác ghi + dòng audit log" trong cùng một transaction: ghi audit thất bại thì thao tác cũng bị huỷ, không bao giờ có thay đổi mà không có dấu vết.',
          how: [
            'Đã có audit cho cùng `requestId` + hành động → 409 `AUDIT_REPLAY` (chống chạy lại một request).',
            'Mở transaction, chạy thao tác, ghi audit `SUCCESS` (ai làm, làm gì, với ai, lúc nào).'
          ]
        }),
        model('Tài khoản', 'models/user.model.ts', {
          does: 'Collection `users`: trường `status` (ACTIVE / LOCKED) và `credentialVersion` là hai trường bị thay đổi khi khoá.'
        })
      ]
    })
  ]
};
