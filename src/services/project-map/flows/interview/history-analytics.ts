// Tác dụng: Luồng "Lịch sử & thống kê cá nhân" trên sơ đồ: trang /history (lọc, sắp xếp, phân trang các phiên)
//   và /analytics (điểm theo thời gian, trung bình theo tiêu chí). Mỗi bước có mô tả làm gì, làm thế nào.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, hook, page, repository, route, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'history-analytics',
  title: 'Lịch sử & thống kê cá nhân',
  group: 'INTERVIEW',
  summary:
    'Hai trang để người dùng nhìn lại quá trình luyện tập: /history liệt kê các phiên đã làm (lọc theo vị trí, cấp độ, công nghệ, trạng thái, khoảng ngày; sắp xếp; phân trang) và /analytics vẽ điểm theo thời gian cùng điểm trung bình từng tiêu chí. Bộ lọc nằm trên URL nên gửi link là giữ nguyên bộ lọc.',
  children: [
    page('Trang /history', 'pages/InterviewHistoryPage.tsx', {
      symbols: ['InterviewHistoryPage'],
      does: 'Màn hình lịch sử: thanh lọc, bảng các phiên, phân trang; bấm một phiên để mở lại phòng (nếu đang làm) hoặc trang kết quả.',
      how: [
        'Lấy danh sách vị trí / cấp độ / công nghệ để hiện tên thay cho id.',
        'Dữ liệu và bộ lọc lấy từ `useInterviewHistory`.'
      ],
      children: [
        component('Bộ lọc', 'features/InterviewHistory/HistoryFilters.tsx', {
          symbols: ['HistoryFilters'],
          does: 'Các ô chọn vị trí, cấp độ, công nghệ, trạng thái, khoảng ngày và cách sắp xếp; mỗi lần đổi gọi `onChange`.'
        }),
        component('Bảng phiên', 'features/InterviewHistory/HistoryTable.tsx', {
          symbols: ['HistoryTable'],
          does: 'Bảng mỗi dòng một phiên: ngày, vị trí, cấp độ, công nghệ, trạng thái, điểm; bấm dòng thì gọi `onOpen`.'
        }),
        hook('Tải lịch sử', 'features/InterviewHistory/useInterviewHistory.ts', {
          symbols: ['useInterviewHistory'],
          does: 'Đọc bộ lọc từ URL, gọi API lịch sử mỗi khi bộ lọc đổi, bỏ qua kết quả của request cũ nếu người dùng đổi lọc nhanh.',
          how: [
            'Bộ lọc = query string (`useSearchParams`); `updateFilters` ghi lại URL.',
            'Mỗi bộ lọc có một "khoá"; chỉ nhận kết quả khớp khoá mới nhất (tránh kết quả cũ đè kết quả mới).',
            '`retry` để tải lại khi lỗi.'
          ],
          children: [
            apiClient('API lịch sử', 'services/api/interviewApi.ts', {
              symbols: ['fetchInterviewHistory'],
              does: 'Gọi GET /interviews/history kèm các tham số lọc, sắp xếp, trang.',
              children: [
                route('interview.route.ts', '/interviews', 'GET', '/history', {
                  does: 'Cửa vào lịch sử phiên của người đang đăng nhập; query được kiểm tra bằng validator trước.',
                  children: [
                    controller('Lịch sử', 'controllers/interview.controller.ts', {
                      symbols: ['getHistory'],
                      does: 'Lấy id người dùng từ token, gọi `interviewService.getInterviewHistory(userId, query)`.',
                      children: [
                        service('Lịch sử phiên', 'services/interview/InterviewService.ts', {
                          symbols: ['getInterviewHistory'],
                          does: 'Chuyển tiếp sang repository lịch sử (service chỉ là lớp trung gian ở đây).',
                          children: [
                            repository('Lọc / sắp xếp / phân trang', 'repositories/interview.repository.ts', {
                              symbols: ['findHistory'],
                              does: 'Truy vấn phiên CỦA người dùng theo bộ lọc, sắp xếp mới / cũ nhất, cắt trang, trả kèm tổng số để vẽ phân trang.',
                              how: [
                                'Luôn lọc theo `userId`; thêm điều kiện vị trí, cấp độ, công nghệ, trạng thái, khoảng ngày nếu có.',
                                'Sắp xếp theo ngày tạo (và `_id` để thứ tự ổn định), bỏ qua `(page − 1) × limit` dòng.',
                                'Chỉ lấy các trường cần cho bảng, không kéo cả câu hỏi / câu trả lời.'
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
    }),
    page('Trang /analytics', 'pages/InterviewAnalyticsPage.tsx', {
      symbols: ['InterviewAnalyticsPage'],
      does: 'Màn hình thống kê: bộ lọc, biểu đồ điểm theo thời gian, các con số tổng (số phiên, điểm trung bình).',
      children: [
        component('Bộ lọc', 'features/InterviewAnalytics/AnalyticsFilters.tsx', {
          symbols: ['AnalyticsFilters'],
          does: 'Lọc thống kê theo vị trí, cấp độ, công nghệ và khoảng ngày.'
        }),
        component('Biểu đồ', 'features/InterviewAnalytics/AnalyticsChart.tsx', {
          symbols: ['AnalyticsChart'],
          does: 'Biểu đồ đường (recharts): điểm tổng của từng phiên theo ngày, kèm các đường điểm theo tiêu chí.'
        }),
        hook('Tải thống kê', 'features/InterviewAnalytics/useInterviewAnalytics.ts', {
          symbols: ['useInterviewAnalytics'],
          does: 'Đọc bộ lọc từ URL và tải số liệu thống kê mỗi khi bộ lọc đổi.',
          children: [
            apiClient('API thống kê', 'services/api/interviewApi.ts', {
              symbols: ['getAnalytics'],
              does: 'Gọi GET /interviews/analytics kèm bộ lọc.',
              children: [
                route('interview.route.ts', '/interviews', 'GET', '/analytics', {
                  does: 'Cửa vào số liệu thống kê cá nhân.',
                  children: [
                    controller('Thống kê', 'controllers/interview.controller.ts', {
                      symbols: ['getAnalytics'],
                      does: 'Lấy id người dùng, gọi `interviewService.getInterviewAnalytics(userId, query)`.',
                      children: [
                        service('Thống kê cá nhân', 'services/interview/InterviewService.ts', {
                          symbols: ['getInterviewAnalytics'],
                          does: 'Chuyển tiếp sang repository thống kê.',
                          children: [
                            repository('Aggregate điểm', 'repositories/interview.repository.ts', {
                              symbols: ['getAnalytics'],
                              does: 'Dùng aggregation của MongoDB tính trên các phiên COMPLETED có điểm hợp lệ (0–10): chuỗi điểm theo thời gian, điểm trung bình tổng và theo từng tiêu chí.',
                              how: [
                                'Lọc phiên của người dùng, đã hoàn thành, theo bộ lọc.',
                                'Một nhánh `$group` tính số phiên và điểm trung bình; một nhánh `$unwind` các tiêu chí rồi `$group` theo tên tiêu chí.',
                                'Tất cả tính trong database, server không phải tải từng phiên về.'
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
    })
  ]
};
