// Tác dụng: Luồng "Admin: blueprint phỏng vấn" trên sơ đồ: trang /admin/blueprints tạo / sửa / công bố / lưu trữ
//   "khung đề" theo vị trí + cấp độ; bản đã công bố được bộ chọn câu hỏi của phiên thủ công đọc.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, hook, model, page, repository, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'admin-blueprints',
  title: 'Admin: blueprint phỏng vấn',
  group: 'ADMIN',
  summary:
    'Blueprint là "khung đề" cho một cặp vị trí + cấp độ: bao nhiêu câu, phân bổ theo 5 bậc độ khó, hạn mức theo loại câu, độ phủ công nghệ tối thiểu, bao nhiêu phiên gần đây không được lặp câu. Trang /admin/blueprints cho admin tạo, sửa, công bố, lưu trữ. Bộ chọn câu hỏi của phiên THỦ CÔNG đọc bản đã công bố; số câu luôn bị ép về `QUESTION_COUNT` (blueprint seed 8 câu vẫn chỉ ra 5 câu).',
  children: [
    page('Trang /admin/blueprints', 'pages/AdminInterviewBlueprintPage.tsx', {
      does: 'Màn hình danh sách blueprint với nút tạo mới, sửa, công bố, lưu trữ.',
      children: [
        component('Bảng blueprint', 'features/AdminInterviewBlueprint/components/BlueprintTable.tsx', {
          symbols: ['BlueprintTable'],
          does: 'Bảng blueprint: tên vị trí, cấp độ, số câu, trạng thái; nút Sửa, Công bố, Lưu trữ.'
        }),
        component('Form blueprint', 'features/AdminInterviewBlueprint/components/BlueprintFormModal.tsx', {
          symbols: ['BlueprintFormModal'],
          does: 'Form chọn vị trí + cấp độ, nhập số câu, số câu ở mỗi bậc độ khó (hiện tổng để đối chiếu với số câu), hạn mức loại câu, độ phủ công nghệ.'
        }),
        hook('Tải danh sách', 'features/AdminInterviewBlueprint/hooks/useBlueprintList.ts', {
          symbols: ['useBlueprintList'],
          does: 'Tải danh sách blueprint có phân trang.'
        }),
        hook('Chọn vị trí + cấp độ', 'features/AdminInterviewBlueprint/hooks/useRoleLevelOptions.ts', {
          symbols: ['useRoleLevelOptions'],
          does: 'Tải danh sách vị trí và cấp độ đang hoạt động (tối đa 200 mỗi loại) cho các ô chọn của form.'
        }),
        hook('Tạo / sửa / công bố', 'features/AdminInterviewBlueprint/hooks/useBlueprintMutations.ts', {
          symbols: ['useBlueprintMutations'],
          does: 'Gói các thao tác tạo, sửa, công bố, lưu trữ qua một hàm `run` chung lo trạng thái đang xử lý và lỗi.',
          children: [
            apiClient('API blueprint', 'services/api/adminInterviewBlueprintApi.ts', {
              symbols: ['list', 'create', 'update', 'publish', 'archive'],
              does: 'Gọi /admin/blueprints: GET danh sách, POST tạo, PUT /:id sửa, POST /:id/publish, POST /:id/archive.',
              children: [
                route('admin-interview-blueprint.route.ts', '/admin/blueprints', 'POST', '/', {
                  does: 'Cửa vào tạo blueprint (chỉ ADMIN).',
                  children: [
                    validator('Kiểm tra blueprint', 'validators/interview-blueprint.validator.ts', {
                      symbols: ['blueprintCreateSchema'],
                      does: 'Kiểm tra vị trí, cấp độ, số câu, ma trận độ khó, hạn mức loại câu, độ phủ công nghệ đúng kiểu và trong giới hạn.'
                    }),
                    controller('Tạo', 'controllers/admin-interview-blueprint.controller.ts', {
                      symbols: ['createBlueprint'],
                      does: 'Gọi `blueprintService.createBlueprint(body, adminId, requestId)`, trả 201.'
                    })
                  ]
                }),
                route('admin-interview-blueprint.route.ts', '/admin/blueprints', 'POST', '/:id/publish', {
                  does: 'Cửa vào công bố một blueprint.',
                  children: [
                    controller('Công bố', 'controllers/admin-interview-blueprint.controller.ts', {
                      symbols: ['publishBlueprint'],
                      does: 'Gọi `blueprintService.publishBlueprint(id, adminId, requestId)`.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    }),
    service('Nghiệp vụ blueprint', 'services/question/InterviewBlueprintService.ts', {
      symbols: ['createBlueprint', 'updateBlueprint', 'publishBlueprint', 'archiveBlueprint'],
      does: 'Tạo (mặc định DRAFT), sửa, công bố, lưu trữ blueprint; mỗi thao tác bọc trong `runAuditedMutation` để có audit log.',
      note: 'Công bố KHÔNG tự lưu trữ bản cũ cùng vị trí + cấp độ: nếu có nhiều bản PUBLISHED, bộ chọn lấy bản sửa gần nhất. Service này chưa có test (≈ 8% dòng) — xem CLAUDE.md mục 8.',
      children: [
        repository('Repo blueprint', 'repositories/interview-blueprint.repository.ts', {
          symbols: ['findPublishedForRoleLevel'],
          does: 'Tìm blueprint PUBLISHED của một cặp vị trí + cấp độ, ưu tiên bản sửa gần nhất.'
        }),
        model('Blueprint', 'models/interview-blueprint.model.ts', {
          does: 'Collection blueprint: vị trí, cấp độ, trạng thái, số câu, ma trận 5 bậc độ khó, hạn mức loại câu, độ phủ công nghệ, số phiên không lặp câu, số câu dò.'
        })
      ]
    })
  ]
};
