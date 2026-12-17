// Tác dụng: Luồng "Đối chiếu CV & JD" trên sơ đồ: trang /fit (stepper tải JD → tải CV → tính Fit rồi mở màn hình
//   đối chiếu /fit/:id) và danh sách các bản CV theo JD đã soạn. Mỗi bước có mô tả làm gì, làm thế nào.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, hook, page, route, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'cv-jd-match',
  title: 'Đối chiếu CV & JD',
  group: 'USER',
  summary:
    'Trang /fit (menu "Đối chiếu CV & JD", thay trang "CV của tôi" /cv cũ từ 08/12/2026): người dùng tải JD rồi tải CV, hệ thống tính độ phù hợp và mở màn hình đối chiếu /fit/:id (xem yêu cầu JD và sửa CV trên cùng một trang, MATCH-2), từ đó có thể sang "Trải nghiệm phỏng vấn". Cuối trang liệt kê các bản CV theo JD đã soạn để mở lại.',
  children: [
    page('Trang /fit', 'pages/CvJdMatchPage.tsx', {
      symbols: ['CvJdMatchPage'],
      does: 'Khung trang "Đối chiếu CV & JD": breadcrumb, tiêu đề, stepper đối chiếu và danh sách CV theo JD đã soạn.',
      children: [
        component('Stepper JD → CV → báo cáo', 'features/CvJdMatch/CvJdMatchForm.tsx', {
          symbols: ['CvJdMatchForm'],
          does: 'Ba bước: tải JD, tải CV, rồi tính độ phù hợp và chuyển sang màn hình đối chiếu /fit/:id.',
          how: [
            'Dùng lại nguyên `useFitFlow` và `Step1UploadJd` / `Step2UploadCv` của trang /setup, nên tải và bóc tách JD / CV đi đúng luồng "Tải & bóc tách JD / CV".',
            'Xác nhận kỹ năng CV xong, `Step2UploadCv` gọi `computeFitAssessment` (POST /fit-assessments, 0 token).',
            'Có `fitAssessment` thì `navigate("/fit/<id>", { replace: true })`: bấm Back không quay lại stepper đã xong.'
          ],
          note: 'Kết quả đối chiếu chỉ hiện ở /fit/:id. Trang /setup "Trải nghiệm phỏng vấn" vẫn tính Fit nhưng không hiện báo cáo.',
          children: [
            component('Thanh các bước', 'features/InterviewSetup/components/StepIndicator.tsx', {
              symbols: ['StepIndicator'],
              does: 'Vẽ vòng số + tên từng bước, bước xong có dấu ✓; dùng chung với stepper của /setup.'
            }),
            hook('State machine dùng chung', 'features/InterviewSetup/useFitFlow.ts', {
              symbols: ['useFitFlow'],
              does: 'Giữ bước hiện tại (1 JD, 2 CV, 3 đã tính Fit), JD / CV đang chọn và gọi API tải / sửa / tính Fit.'
            })
          ]
        }),
        component('CV theo JD đã soạn', 'features/CvJdMatch/TailoredCvList.tsx', {
          symbols: ['TailoredCvList'],
          does: 'Liệt kê các bản CV theo JD đã lưu (tên vị trí, điểm, ngày sửa) ; bấm một bản để mở lại màn hình đối chiếu /fit/:id.',
          how: ['Danh sách phụ: lỗi khi tải hoặc chưa có bản nào thì ẩn cả khối, stepper vẫn dùng được.'],
          children: [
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
                          note: 'Bản CV theo JD không phải collection riêng: nó nằm trong trường `tailoredCv` của `FitAssessment`, nên mở lại bằng đường dẫn /fit/<id báo cáo> (đường cũ /fit/:id/cv tự chuyển về đây).'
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
