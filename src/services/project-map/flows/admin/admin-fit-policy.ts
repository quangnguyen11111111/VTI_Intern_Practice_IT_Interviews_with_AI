// Tác dụng: Luồng "Admin: bộ trọng số Fit" trên sơ đồ: trang /admin/fit-policy sửa trọng số chấm độ phù hợp và bật / tắt
//   luật lint CV theo vòng DRAFT → PUBLISHED → ARCHIVED; bản đang công bố được dùng mỗi lần chấm Fit.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, hook, model, page, repository, route, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'admin-fit-policy',
  title: 'Admin: bộ trọng số Fit',
  group: 'ADMIN',
  summary:
    'Trang /admin/fit-policy cho admin chỉnh "luật chơi" của báo cáo độ phù hợp mà không cần sửa code: trọng số nhóm MUST / NICE / lĩnh vực, ngưỡng điểm của từng band, ngưỡng "yêu cầu chặn", và bật / tắt từng luật lint CV. Mỗi lần chỉnh là một phiên bản mới (bản nháp chép từ bản mới nhất); công bố thì bản cũ được lưu trữ. Báo cáo cũ không bị tính lại tự động, nhưng lần chấm sau sẽ dùng bản mới (cache Fit có chứa số phiên bản policy).',
  children: [
    page('Trang /admin/fit-policy', 'pages/AdminFitPolicyPage.tsx', {
      does: 'Màn hình danh sách các phiên bản Fit policy và trình sửa của bản đang chọn; có nút tạo bản nháp mới.',
      children: [
        component('Trình sửa trọng số', 'features/AdminFitPolicy/FitPolicyEditor.tsx', {
          symbols: ['FitPolicyEditor'],
          does: 'Form sửa trọng số nhóm, ngưỡng band (STRONG / MODERATE / STRETCH), ngưỡng yêu cầu chặn và danh sách luật lint CV đang bật; nút Lưu và Công bố.',
          note: 'Chỉ bản DRAFT sửa được; bản đã công bố hiển thị để xem. FITJ-5: khối "Tham số nâng cao" (MUST yếu nhất, xử lý blocker, điểm mức phán) chỉ xem, sửa qua PATCH.'
        }),
        hook('Tải / lưu', 'features/AdminFitPolicy/useAdminFitPolicy.ts', {
          symbols: ['useAdminFitPolicy'],
          does: 'Tải danh sách phiên bản, tạo bản nháp, lưu chỉnh sửa, công bố; sau mỗi thao tác tải lại danh sách.',
          children: [
            apiClient('API Fit policy', 'services/api/adminFitPolicyApi.ts', {
              symbols: ['list', 'createDraft', 'update', 'publish'],
              does: 'Gọi GET /admin/fit-policy, POST (tạo nháp), PATCH /:id (lưu), POST /:id/publish (công bố).',
              children: [
                route('admin-fit-policy.route.ts', '/admin/fit-policy', 'POST', '/', {
                  does: 'Cửa vào tạo bản nháp mới (chỉ ADMIN).',
                  children: [
                    validator('Kiểm tra bản nháp', 'validators/fit-policy.validator.ts', {
                      symbols: ['createFitPolicyDraftSchema'],
                      does: 'Body phải rỗng: bản nháp luôn chép từ bản mới nhất, không nhận dữ liệu từ client lúc tạo.'
                    }),
                    controller('Tạo nháp', 'controllers/admin-fit-policy.controller.ts', {
                      symbols: ['createDraft'],
                      does: 'Lấy phiên bản số lớn nhất, chép toàn bộ trọng số sang một bản DRAFT mới với số phiên bản + 1.',
                      how: ['FITJ-5: chép cả `plusBonusMax` (trước đây bị bỏ sót, bản nháp mới quay về mặc định 5) và `mustWeakestWeight`, `blockerMode`, `judgeLevelMatch`.'],
                      note: 'Chưa có policy nào (DB chưa seed) → 409 `FIT_POLICY_EMPTY`.'
                    })
                  ]
                }),
                route('admin-fit-policy.route.ts', '/admin/fit-policy', 'PATCH', '/:id', {
                  does: 'Cửa vào lưu chỉnh sửa một bản nháp.',
                  children: [
                    validator('Kiểm tra trường sửa', 'validators/fit-policy.validator.ts', {
                      symbols: ['updateFitPolicySchema', 'updateFitPolicyBodySchema'],
                      does: 'Chỉ nhận các trường đã biết, trong khoảng hợp lệ; FITJ-5 thêm `mustWeakestWeight` 0–1, `blockerMode`, `judgeLevelMatch` (ĐỦ ≥ MỘT PHẦN ≥ CHUYỂN ĐỔI).'
                    }),
                    controller('Sửa', 'controllers/admin-fit-policy.controller.ts', {
                      symbols: ['update'],
                      does: 'Chỉ cho sửa bản DRAFT (khác → 409 `FIT_POLICY_NOT_DRAFT`, phải tạo bản nháp mới), rồi ghi các trường gửi lên.'
                    })
                  ]
                }),
                route('admin-fit-policy.route.ts', '/admin/fit-policy', 'POST', '/:id/publish', {
                  does: 'Cửa vào công bố một bản nháp.',
                  children: [
                    controller('Công bố', 'controllers/admin-fit-policy.controller.ts', {
                      symbols: ['publish'],
                      does: 'Bản đang công bố cũ chuyển ARCHIVED, bản này thành PUBLISHED kèm thời điểm công bố; gọi lại với bản đã công bố thì không đổi gì.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    }),
    repository('Controller gọi thẳng repository', 'repositories/fit-policy.repository.ts', {
      symbols: ['FitPolicyRepository', 'findPublished'],
      does: 'Đọc / ghi collection Fit policy. Chức năng này không có service riêng: controller gọi thẳng repository vì logic chỉ là đổi trạng thái.',
      note: '`findPublished` được `FitAssessmentService.loadInputs` gọi mỗi lần chấm Fit; không có bản PUBLISHED thì chấm Fit báo lỗi 500.',
      children: [
        model('Bộ trọng số', 'models/fit-policy.model.ts', {
          does: 'Collection Fit policy: số phiên bản, trạng thái, trọng số nhóm, hệ số khớp / bằng chứng / độ mới / cấp độ, ngưỡng band, ngưỡng chặn, luật lint CV đang bật.',
          note: 'FITJ-5 thêm `mustWeakestWeight` (mặc định 0), `blockerMode` (mặc định DOWNGRADE_BAND), `judgeLevelMatch` (1 / 0.6 / 0.45): mặc định cho kết quả y như trước.'
        })
      ]
    })
  ]
};
