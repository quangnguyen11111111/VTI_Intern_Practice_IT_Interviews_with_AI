// Tác dụng: Luồng "Admin: system prompt cho AI" trên sơ đồ: trang /admin/system-prompts lọc, tạo bản nháp, công bố,
//   quay lại bản cũ; service quản lý phiên bản prompt. Mỗi bước có mô tả làm gì, làm thế nào.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, hook, model, page, repository, route, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'admin-system-prompts',
  title: 'Admin: system prompt cho AI',
  group: 'ADMIN',
  summary:
    'Trang /admin/system-prompts quản lý các phiên bản "system prompt" theo khoá + loại (GENERATION / EVALUATION / LEARNING_PATH) + ngôn ngữ: tạo bản nháp, công bố (bản đang công bố trước đó tự lưu trữ), quay lại nội dung bản cũ. Lưu ý quan trọng: prompt mà AI thật sự dùng hiện nằm trong code (`services/ai/*-prompt.ts`, có hằng số phiên bản riêng); bản trong DB chưa được dùng khi gọi AI (để tham khảo). Từ M1 (25/11/2026), phiên phỏng vấn ghi phiên bản prompt THẬT trong code vào `aiPromptVersions`.',
  children: [
    page('Trang /admin/system-prompts', 'pages/AdminSystemPromptsPage.tsx', {
      does: 'Màn hình quản lý prompt: bộ lọc, danh sách phiên bản, nút tạo bản nháp, xem nội dung, công bố, quay lại.',
      children: [
        component('Bộ lọc', 'features/AdminSystemPrompts/components/SystemPromptFilter.tsx', {
          symbols: ['SystemPromptFilter'],
          does: 'Lọc theo loại prompt (GENERATION / EVALUATION / LEARNING_PATH), ngôn ngữ và trạng thái (nháp / đang công bố / đã lưu trữ).'
        }),
        component('Danh sách phiên bản', 'features/AdminSystemPrompts/components/SystemPromptList.tsx', {
          symbols: ['SystemPromptList'],
          does: 'Bảng các phiên bản: khoá, loại, ngôn ngữ, số phiên bản, trạng thái; mỗi dòng có nút Xem, Công bố (bản nháp) hoặc Quay lại (bản đang công bố).'
        }),
        component('Form tạo / sửa', 'features/AdminSystemPrompts/components/SystemPromptFormModal.tsx', {
          symbols: ['SystemPromptFormModal'],
          does: 'Hộp thoại nhập khoá prompt, loại, ngôn ngữ và nội dung để tạo một bản nháp mới.',
          note: 'Không sửa đè bản cũ: mỗi lần lưu là một phiên bản mới, giữ lịch sử đầy đủ.'
        }),
        hook('Tải danh sách', 'features/AdminSystemPrompts/hooks/useSystemPrompts.ts', {
          symbols: ['useSystemPrompts'],
          does: 'Tải danh sách prompt theo bộ lọc, giữ trạng thái đang tải / lỗi.'
        }),
        hook('Tạo / công bố / rollback', 'features/AdminSystemPrompts/hooks/usePromptMutations.ts', {
          symbols: ['usePromptMutations'],
          does: 'Ba thao tác ghi: tạo bản nháp, công bố một bản, quay lại; mỗi thao tác có trạng thái đang xử lý và thông báo lỗi riêng.',
          children: [
            apiClient('API system prompt', 'services/api/adminSystemPromptApi.ts', {
              symbols: ['getPrompts', 'createDraft', 'publishPrompt', 'rollbackPrompt'],
              does: 'Gọi các API /admin/prompts: GET danh sách, POST tạo nháp, POST /:id/publish, POST /:id/rollback.',
              children: [
                route('admin-system-prompt.route.ts', '/admin/prompts', 'POST', '/', {
                  does: 'Cửa vào tạo bản nháp prompt (chỉ ADMIN).',
                  children: [
                    controller('Tạo nháp', 'controllers/admin-system-prompt.controller.ts', {
                      symbols: ['createDraft'],
                      does: 'Lấy id admin và các trường khoá / loại / ngôn ngữ / nội dung, gọi `service.createDraft`, trả 201.'
                    })
                  ]
                }),
                route('admin-system-prompt.route.ts', '/admin/prompts', 'GET', '/', {
                  does: 'Cửa vào danh sách các phiên bản prompt, lọc qua query.',
                  children: [
                    controller('Danh sách', 'controllers/admin-system-prompt.controller.ts', {
                      symbols: ['listVersions'],
                      does: 'Đọc bộ lọc `promptKey`, `type`, `language`, `status` và gọi `service.listVersions`.'
                    })
                  ]
                }),
                route('admin-system-prompt.route.ts', '/admin/prompts', 'POST', '/:id/publish', {
                  does: 'Cửa vào công bố một phiên bản.',
                  children: [
                    controller('Công bố', 'controllers/admin-system-prompt.controller.ts', {
                      symbols: ['publish'],
                      does: 'Gọi `service.publish(id, adminId)` và trả bản vừa công bố.'
                    })
                  ]
                }),
                route('admin-system-prompt.route.ts', '/admin/prompts', 'POST', '/:id/rollback', {
                  does: 'Cửa vào quay lại phiên bản đã công bố trước đó.',
                  children: [
                    controller('Quay lại', 'controllers/admin-system-prompt.controller.ts', {
                      symbols: ['rollback'],
                      does: 'Gọi `service.rollback(id, adminId)` và trả bản mới được công bố.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    }),
    service('Version hoá prompt', 'services/ai/SystemPromptService.ts', {
      symbols: ['createDraft', 'publish', 'rollback', 'getPublished'],
      does: 'Quản lý vòng đời từng phiên bản prompt: DRAFT → PUBLISHED → ARCHIVED; mỗi bộ (khoá, loại, ngôn ngữ) chỉ có đúng một bản đang công bố.',
      how: [
        '`createDraft`: kiểm tra nội dung hợp lệ, lấy số phiên bản kế tiếp, tạo bản DRAFT.',
        '`publish`: bản đã công bố thì thôi (gọi lại không sao); bản đã lưu trữ không công bố lại được; còn lại thì lưu trữ bản đang công bố cũ rồi công bố bản này.',
        '`rollback` (gọi trên bản đang công bố): tìm bản đã từng công bố ngay trước nó, tạo một phiên bản MỚI chép nội dung bản đó và công bố.',
        '`getPublished`: lấy bản đang công bố theo (khoá, loại, ngôn ngữ).'
      ],
      note: 'Hiện không luồng phỏng vấn nào gọi `getPublished` (luồng cũ từng ghi số phiên bản này vào phiên đã gỡ ở M1). Nội dung prompt AI dùng thật nằm trong code: sửa ở `services/ai/*-prompt.ts` và tăng hằng số phiên bản tương ứng.',
      children: [
        repository('Draft / publish / archive', 'repositories/system-prompt.repository.ts', {
          symbols: ['SystemPromptRepository'],
          does: 'Đọc / ghi collection prompt: tạo nháp, tính số phiên bản kế, lưu trữ bản đang công bố, công bố một bản, tìm bản đang công bố.'
        }),
        model('System prompt', 'models/system-prompt.model.ts', {
          symbols: ['SystemPromptModel'],
          does: 'Collection prompt: khoá, loại, ngôn ngữ, nội dung, số phiên bản, trạng thái, người tạo, thời điểm công bố.'
        })
      ]
    })
  ]
};
