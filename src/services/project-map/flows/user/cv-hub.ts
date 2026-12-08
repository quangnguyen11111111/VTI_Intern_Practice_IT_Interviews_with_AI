// Tác dụng: Luồng "CV Hub" trên sơ đồ: trang /cv liệt kê CV đã tải và các bản CV theo JD đã lưu, cho tải thêm
//   và xoá CV. Mỗi bước có mô tả làm gì, làm thế nào.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, controller, hook, page, repository, route, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'cv-hub',
  title: 'CV Hub',
  group: 'USER',
  summary:
    'Trang /cv ("CV của tôi"): một nơi xem lại mọi CV đã tải lên và mọi bản "CV theo JD" đã soạn, tải thêm CV mới, xoá CV cũ, và mở lại bản CV theo JD để sửa tiếp.',
  children: [
    page('Trang /cv', 'pages/CvHubPage.tsx', {
      symbols: ['CvHubPage'],
      does: 'Màn hình CV Hub: danh sách CV (kèm kỹ năng), danh sách CV theo JD (kèm điểm), khung tải CV mới và nút xoá có hỏi xác nhận.',
      how: [
        'Lấy dữ liệu và thao tác từ `useCvHub`.',
        'Chưa có CV nào thì mở sẵn khung tải lên.',
        'Xoá hỏi lại bằng `window.confirm` ("không thể hoàn tác") rồi mới gọi `remove(id)`.'
      ],
      children: [
        hook('Tải danh sách, thêm, xoá', 'features/CvHub/useCvHub.ts', {
          symbols: ['useCvHub'],
          does: 'Tải danh sách CV và danh sách CV theo JD, cung cấp hàm tải CV (file / chữ) và xoá CV, tự tải lại danh sách sau mỗi thao tác.',
          how: [
            'Danh sách CV là chính: lỗi thì hiện thông báo lỗi.',
            'Danh sách CV theo JD là phụ: lỗi thì coi như rỗng, trang vẫn dùng được.',
            'Tải CV mới dùng chung API với bước 2 của /setup (`createCandidateProfile`).'
          ],
          children: [
            apiClient('Danh sách CV', 'services/api/intakeApi.ts', {
              symbols: ['listCandidateProfiles', 'createCandidateProfile', 'deleteCandidateProfile'],
              does: 'Gọi API intake: liệt kê CV, tải CV mới, xoá CV.',
              note: 'Tải và xoá CV đi đúng luồng đã mô tả trong chức năng "Tải & bóc tách JD / CV" (xoá CV kéo theo xoá các báo cáo Fit của CV đó).',
              children: [
                route('intake.route.ts', '/intake', 'GET', '/candidate-profiles', {
                  does: 'Cửa vào lấy danh sách CV của người đang đăng nhập.',
                  children: [
                    controller('Liệt kê CV', 'controllers/intake.controller.ts', {
                      symbols: ['listCandidateProfiles'],
                      does: 'Gọi repository lấy CV đang hoạt động của người dùng và trả về.',
                      children: [
                        repository('CV đang hoạt động của user', 'repositories/candidate-profile.repository.ts', {
                          symbols: ['findActiveForUser'],
                          does: 'Lấy mọi CV `ACTIVE` của người dùng, mới sửa gần nhất lên đầu, gắn sẵn tên kỹ năng để hiển thị.'
                        })
                      ]
                    })
                  ]
                })
              ]
            }),
            apiClient('Danh sách CV theo JD', 'services/api/fitApi.ts', {
              symbols: ['listTailoredCvs'],
              does: 'Gọi GET /fit-assessments/tailored-cvs lấy các bản CV theo JD đã lưu.',
              children: [
                route('fit.route.ts', '/fit-assessments', 'GET', '/tailored-cvs', {
                  does: 'Cửa vào liệt kê các bản CV theo JD của người dùng.',
                  note: 'Khai báo TRƯỚC route `/:id` trong file, nếu không Express sẽ hiểu "tailored-cvs" là một id.',
                  children: [
                    controller('Liệt kê CV theo JD', 'controllers/fit.controller.ts', {
                      symbols: ['listTailoredCvs'],
                      does: 'Gọi `tailoredCvService.list(userId)` và trả danh sách.',
                      children: [
                        service('Gom bản nháp đã lưu', 'services/fit/TailoredCvService.ts', {
                          symbols: ['list'],
                          does: 'Tìm tối đa 50 báo cáo Fit có bản CV theo JD (mới sửa nhất trước), ghép tên vị trí từ JD tương ứng, trả về id, tên vị trí, điểm, ngày sửa.',
                          note: 'Bản CV theo JD không phải collection riêng: nó nằm trong trường `tailoredCv` của `FitAssessment`, nên mở lại bằng đường dẫn /fit/<id báo cáo>/cv.'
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
