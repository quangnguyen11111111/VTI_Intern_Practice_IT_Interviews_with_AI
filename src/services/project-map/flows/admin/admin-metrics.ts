// Tác dụng: Luồng "Admin: số liệu thống kê" trên sơ đồ: trang /admin/metrics xem số người dùng theo trạng thái,
//   số phiên theo trạng thái và lượng token AI trong một khoảng ngày.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, controller, hook, page, repository, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'admin-metrics',
  title: 'Admin: số liệu thống kê',
  group: 'ADMIN',
  summary:
    'Trang /admin/metrics là "bảng điều khiển" của admin: số tài khoản theo trạng thái (tại thời điểm hiện tại), số phiên phỏng vấn theo trạng thái và tổng token AI đã dùng trong khoảng ngày chọn (mặc định từ đầu tháng tới nay). Các trang admin khác có link về đây.',
  children: [
    page('Trang /admin/metrics', 'pages/AdminMetricsPage.tsx', {
      symbols: ['AdminMetricsPage'],
      does: 'Màn hình số liệu: hai ô chọn ngày bắt đầu / kết thúc, nút tải lại, các thẻ số liệu người dùng / phiên / token.',
      children: [
        hook('Tải theo khoảng ngày', 'features/AdminMetrics/useAdminMetrics.ts', {
          symbols: ['useAdminMetrics'],
          does: 'Giữ khoảng ngày (mặc định từ ngày 1 của tháng này tới nay), tải số liệu khi mở trang và mỗi khi đổi khoảng ngày.',
          children: [
            apiClient('API thống kê', 'services/api/adminMetricsApi.ts', {
              symbols: ['getMetrics'],
              does: 'Gọi GET /admin/metrics?from=…&to=….',
              children: [
                route('admin-metrics.route.ts', '/admin', 'GET', '/metrics', {
                  does: 'Cửa vào số liệu thống kê (chỉ ADMIN).',
                  children: [
                    validator('Kiểm tra from / to', 'validators/admin.validator.ts', {
                      symbols: ['adminMetricsSchema'],
                      does: 'Query chỉ được có `from` và `to` dạng ngày.'
                    }),
                    controller('Thống kê', 'controllers/admin-metrics.controller.ts', {
                      symbols: ['getMetrics'],
                      does: 'Đổi `from` / `to` sang ngày; sai định dạng hoặc `from` không trước `to` → 400; rồi gọi service.',
                      children: [
                        service('Gom số liệu', 'services/admin/AdminMetricsService.ts', {
                          symbols: ['getMetrics'],
                          does: 'Chạy song song hai truy vấn (người dùng, phiên phỏng vấn) và ghép thành một kết quả.',
                          children: [
                            repository('Aggregate Mongo', 'repositories/admin-metrics.repository.ts', {
                              symbols: ['AdminMetricsRepository'],
                              does: 'Đếm bằng aggregation của MongoDB: tài khoản theo ACTIVE / LOCKED / INACTIVE; phiên tạo trong [from, to) theo trạng thái; tổng token vào / ra của AI.',
                              note: 'Số liệu người dùng là ảnh chụp hiện tại, KHÔNG lọc theo khoảng ngày; chỉ số liệu phiên mới lọc theo ngày.'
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
        })
      ]
    })
  ]
};
