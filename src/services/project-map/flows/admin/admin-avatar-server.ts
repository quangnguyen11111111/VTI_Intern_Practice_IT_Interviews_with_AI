// Tác dụng: Luồng "Admin: máy GPU người phỏng vấn ảo" trên sơ đồ (AVATAR-1): admin xem trạng thái và bật / tắt máy
//   GPU L4 cố định trên Google Cloud ngay trên giao diện web, không cần vào Google Cloud Console.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, controller, group, hook, middleware, model, page, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'admin-avatar-server',
  title: 'Admin: máy GPU người phỏng vấn ảo',
  group: 'ADMIN',
  summary:
    'Người phỏng vấn ảo (phòng gọi video) chạy trên một máy GPU L4 thuê theo giờ trên Google Cloud. Máy là MỘT VM cố định: Tắt chỉ dừng máy (giữ đĩa, IP tĩnh), Bật mở lại đúng máy đó. Admin bấm Bật / Tắt ngay trên trang web: backend gọi Compute Engine API bằng service account riêng chỉ có quyền xem / bật / tắt. Bật mất vài phút nên chạy nền, giao diện hỏi lại trạng thái. Quên tắt thì máy vẫn tự dừng sau 30 phút không nói, chậm nhất 6 giờ.',
  children: [
    page('Trang /admin/avatar-server', 'pages/AdminAvatarServerPage.tsx', {
      does: 'Thẻ trạng thái máy (màu theo trạng thái), zone, loại máy, giờ tự tắt, số phiên video; nút Bật (chỉ khi đã tắt) và Tắt (hỏi lại, báo nếu đang có phiên).',
      children: [
        hook('Tải / tự cập nhật / Bật / Tắt', 'features/AdminAvatarServer/useAdminAvatarServer.ts', {
          symbols: ['useAdminAvatarServer'],
          does: 'Tải trạng thái, tự hỏi lại mỗi 10 giây khi máy đang chuyển trạng thái (30 giây khi đứng yên); bấm Bật / Tắt thì gọi API rồi tải lại ngay.',
          children: [
            apiClient('API máy GPU', 'services/api/adminAvatarServerApi.ts', {
              symbols: ['getStatus', 'start', 'stop'],
              does: 'Gọi GET /admin/avatar-server, POST /start, POST /stop.',
              children: [
                route('admin-avatar-server.route.ts', '/admin/avatar-server', 'GET', '/', {
                  does: 'Cửa vào xem trạng thái máy GPU (chỉ ADMIN): chưa có máy / đã tắt / đang bật / đang khởi động / sẵn sàng / đang tắt.',
                  children: [
                    middleware('Chỉ admin', 'middlewares/auth.middleware.ts', {
                      symbols: ['authenticate', 'requireAdmin'],
                      does: 'Gắn cho cả router: chưa đăng nhập → 401, không phải ADMIN → 403. Ứng viên không xem được cả trạng thái.'
                    }),
                    controller('Xem trạng thái', 'controllers/admin-avatar-server.controller.ts', {
                      symbols: ['status'],
                      does: 'Gọi AvatarVmService.status và trả JSON.'
                    }),
                    service('Gộp trạng thái', 'services/avatar/vm/AvatarVmService.ts', {
                      symbols: ['status', 'phaseOf', 'findInstance'],
                      does: 'Tìm VM ở các zone; VM chạy thì hỏi thêm máy dựng hình Ditto đã trả lời chưa; gộp thành một trạng thái để hiển thị.',
                      how: [
                        'Không có VM → MISSING; TERMINATED → OFF; PROVISIONING / STAGING → STARTING; STOPPING → STOPPING.',
                        'RUNNING mà Ditto chưa trả lời → BOOTING; RUNNING + Ditto trả lời → READY (kèm số phiên video, giờ tự dừng).',
                        'READY thì đóng cầu dao `avatar` để người dùng có video ngay, không phải chờ hết thời gian nghỉ của cầu dao.'
                      ]
                    })
                  ]
                }),
                route('admin-avatar-server.route.ts', '/admin/avatar-server', 'POST', '/start', {
                  does: 'Cửa vào bật máy GPU; hạn mức riêng 10 thao tác / 10 phút / admin vì máy GPU tính tiền theo giờ.',
                  children: [
                    validator('Body rỗng', 'validators/admin.validator.ts', {
                      symbols: ['adminAvatarServerSchema'],
                      does: 'Không nhận tham số nào: chỉ có một máy cố định, client không chọn được máy hay zone.'
                    }),
                    controller('Bật', 'controllers/admin-avatar-server.controller.ts', {
                      symbols: ['start'],
                      does: 'Trả 202 ngay kèm việc nền; giao diện hỏi lại GET / để biết tiến độ.'
                    }),
                    service('Bật lại máy cố định', 'services/avatar/vm/AvatarVmService.ts', {
                      symbols: ['start', 'prepare', 'runJob'],
                      does: 'Kiểm tra máy đang tắt, ghi audit, rồi chạy nền lệnh start của Google cho đúng máy ở đúng zone.',
                      how: [
                        'Đang có việc bật / tắt dở → 409 `AVATAR_VM_BUSY`; chưa có máy → 409 `AVATAR_VM_NOT_FOUND`; máy không ở trạng thái tắt → 409 `AVATAR_VM_NOT_OFF`.',
                        'Zone của máy hết GPU L4 → việc nền báo STOCKOUT, máy vẫn tắt, admin bấm lại sau.'
                      ],
                      note: 'Trạng thái việc nền nằm trong bộ nhớ của tiến trình backend; trạng thái VM luôn đọc thẳng từ Google nên khởi động lại backend không làm sai.',
                      children: [
                        service('Gọi Compute Engine', 'services/avatar/vm/GoogleComputeAvatarVmGateway.ts', {
                          symbols: ['startInstance', 'stopInstance', 'getInstance', 'classifyComputeError'],
                          does: 'Lớp mỏng gọi thư viện @google-cloud/compute bằng service account riêng (AVATAR_GCP_KEY_FILE).',
                          how: ['Lỗi chỉ đưa ra loại (STOCKOUT / PERMISSION / NOT_FOUND / OTHER), không đưa thông báo thô của Google ra API hay log.']
                        }),
                        group('Chuẩn bị một lần (scripts/avatar-server/avatar-server.sh)', [], {
                          does: 'Tạo máy cố định và service account bằng script trên máy dev; sau đó chỉ cần nút Bật / Tắt trên web.',
                          how: [
                            '`start` lần đầu tạo VM cố định từ image (tự dừng sau 6h, không gắn service account).',
                            '`make-admin-sa` tạo service account chỉ có 5 quyền: xem / liệt kê / bật / tắt VM, xem tiến độ thao tác.'
                          ]
                        }),
                        model('Nhật ký kiểm toán', 'models/audit-log.model.ts', {
                          does: 'Mỗi lần bấm Bật / Tắt ghi một dòng: admin nào, START_AVATAR_VM hay STOP_AVATAR_VM, thành công hay lỗi.'
                        })
                      ]
                    })
                  ]
                }),
                route('admin-avatar-server.route.ts', '/admin/avatar-server', 'POST', '/stop', {
                  does: 'Cửa vào tắt máy GPU: chỉ dừng máy, đĩa và IP tĩnh vẫn giữ để lần sau bật lại.',
                  children: [
                    controller('Tắt', 'controllers/admin-avatar-server.controller.ts', { symbols: ['stop'], does: 'Trả 202; Google dừng máy chạy nền.' }),
                    service('Dừng máy', 'services/avatar/vm/AvatarVmService.ts', {
                      symbols: ['stop'],
                      does: 'Máy đã tắt → 409 `AVATAR_VM_ALREADY_OFF`; đang chạy thì ghi audit rồi gọi lệnh stop của Google.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    })
  ]
};
