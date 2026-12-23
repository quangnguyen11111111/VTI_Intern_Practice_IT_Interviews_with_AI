// Tác dụng: Luồng "Admin: cây kỹ năng" trên sơ đồ: trang /admin/skill-taxonomy tìm, sửa, duyệt kỹ năng; service ghi
//   audit và làm mới cache của SkillNormalizer; job 24h đề xuất kỹ năng mới từ các từ không khớp trong CV / JD.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, hook, job, model, page, repository, route, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'admin-skill-taxonomy',
  title: 'Admin: cây kỹ năng',
  group: 'ADMIN',
  summary:
    '"Cây kỹ năng" (khoảng 229 kỹ năng seed sẵn) là từ điển chung để hệ thống hiểu "ReactJS" và "React.js" là cùng một kỹ năng, và React là con của JavaScript. Bóc tách CV / JD, chấm Fit và chọn câu hỏi đều dựa vào nó. Trang /admin/skill-taxonomy cho admin sửa tên, bí danh, quan hệ cha – con, và duyệt các kỹ năng mới mà job nền tự đề xuất mỗi 24 giờ.',
  children: [
    page('Trang /admin/skill-taxonomy', 'pages/AdminSkillTaxonomyPage.tsx', {
      does: 'Màn hình cây kỹ năng: bộ lọc, bảng kỹ năng (kỹ năng đề xuất nhiều lần lên đầu), nút sửa và nút duyệt.',
      children: [
        component('Bộ lọc', 'features/AdminSkillTaxonomy/components/SkillNodeFilter.tsx', {
          symbols: ['SkillNodeFilter'],
          does: 'Tìm theo tên, mã hoặc bí danh; lọc theo trạng thái (ACTIVE / PENDING_REVIEW…) và loại kỹ năng.'
        }),
        component('Danh sách kỹ năng', 'features/AdminSkillTaxonomy/components/SkillNodeList.tsx', {
          symbols: ['SkillNodeList'],
          does: 'Bảng kỹ năng: mã, tên en / vi, bí danh, trạng thái, số lần được đề xuất; nút Sửa, và nút Duyệt cho kỹ năng đang chờ.'
        }),
        component('Sửa kỹ năng', 'features/AdminSkillTaxonomy/components/SkillNodeEditModal.tsx', {
          symbols: ['SkillNodeEditModal'],
          does: 'Hộp thoại sửa tên tiếng Anh / tiếng Việt và danh sách bí danh (mỗi dòng một bí danh) của một kỹ năng.'
        }),
        hook('Tải danh sách', 'features/AdminSkillTaxonomy/hooks/useSkillNodes.ts', {
          symbols: ['useSkillNodes'],
          does: 'Tải danh sách kỹ năng có phân trang theo bộ lọc.'
        }),
        hook('Sửa / duyệt', 'features/AdminSkillTaxonomy/hooks/useSkillNodeMutations.ts', {
          symbols: ['useSkillNodeMutations'],
          does: 'Gửi chỉnh sửa hoặc duyệt một kỹ năng, giữ trạng thái đang xử lý và lỗi.',
          children: [
            apiClient('API cây kỹ năng', 'services/api/adminSkillNodeApi.ts', {
              symbols: ['getSkillNodes', 'updateSkillNode', 'approveSkillNode'],
              does: 'Gọi GET /admin/skill-nodes, PUT /admin/skill-nodes/:id, POST /admin/skill-nodes/:id/approve.',
              children: [
                route('admin-skill-node.route.ts', '/admin/skill-nodes', 'GET', '/', {
                  does: 'Cửa vào danh sách kỹ năng (chỉ ADMIN).',
                  children: [
                    controller('Danh sách', 'controllers/admin-skill-node.controller.ts', {
                      symbols: ['getSkillNodes'],
                      does: 'Gọi `skillNodeService.getAllSkillNodes(query)` và trả danh sách + phân trang.'
                    })
                  ]
                }),
                route('admin-skill-node.route.ts', '/admin/skill-nodes', 'PUT', '/:id', {
                  does: 'Cửa vào sửa một kỹ năng.',
                  children: [
                    controller('Sửa', 'controllers/admin-skill-node.controller.ts', {
                      symbols: ['updateSkillNode'],
                      does: 'Gọi `skillNodeService.updateSkillNode(id, body, adminId, requestId)`.'
                    })
                  ]
                }),
                route('admin-skill-node.route.ts', '/admin/skill-nodes', 'POST', '/:id/approve', {
                  does: 'Cửa vào duyệt một kỹ năng do hệ thống đề xuất.',
                  children: [
                    controller('Duyệt', 'controllers/admin-skill-node.controller.ts', {
                      symbols: ['approveSkillNode'],
                      does: 'Gọi `skillNodeService.approveSkillNode(id, adminId, requestId)`.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    }),
    service('Nghiệp vụ cây kỹ năng', 'services/taxonomy/SkillNodeService.ts', {
      symbols: ['getAllSkillNodes', 'updateSkillNode', 'approveSkillNode'],
      does: 'Tìm kiếm kỹ năng, sửa (chuẩn hoá bí danh) và duyệt kỹ năng; mọi thao tác ghi có audit log và xoá cache của bộ chuẩn hoá để có hiệu lực ngay.',
      how: [
        '`getAllSkillNodes`: tìm gần đúng trong mã, tên en / vi, bí danh; sắp xếp theo số lần được đề xuất rồi ngày tạo; mặc định 20 dòng / trang.',
        '`updateSkillNode`: kiểm kỹ năng cha (`assertValidParent`: phải tồn tại, khác chính nó, không phải con cháu của nó → 400 `TAXONOMY_PARENT_NOT_FOUND` / `TAXONOMY_PARENT_CYCLE`), chuẩn hoá và bỏ trùng bí danh (rỗng hết → 400), cập nhật trong `runAuditedMutation`.',
        '`approveSkillNode`: chỉ duyệt kỹ năng đang `PENDING_REVIEW` (khác → 400), chuyển ACTIVE và ghi người duyệt, thời điểm duyệt.',
        'Sau khi ghi: `skillNormalizer.invalidateCache()`.'
      ],
      children: [
        repository('Đọc / ghi kỹ năng', 'repositories/skill-node.repository.ts', {
          symbols: ['SkillNodeRepository'],
          does: 'Đọc / ghi collection `SkillNode`: kỹ năng đang dùng, tìm theo bí danh, kỹ năng chờ duyệt.'
        }),
        model('Kỹ năng', 'models/skill-node.model.ts', {
          does: 'Collection `SkillNode`: mã, tên en / vi, bí danh, `parentId` (cha), `relatedIds` (liên quan), loại, trạng thái, số lần được đề xuất.'
        }),
        service('Bộ chuẩn hoá dùng cây này', 'services/taxonomy/SkillNormalizer.ts', {
          symbols: ['invalidateCache'],
          does: 'Xoá bảng tra bí danh đang giữ trong bộ nhớ; lần khớp kỹ năng tiếp theo sẽ nạp lại cây từ DB, nên chỉnh sửa có hiệu lực ngay.',
          note: 'Bảng tra này được dùng khi bóc tách JD / CV, chấm Fit, dò kỹ năng trong câu trả lời phỏng vấn. Danh sách bí danh "mơ hồ" cần từ ngữ cảnh nằm trong code (`taxonomy/ambiguous-aliases.ts`), admin chưa sửa được trên màn này.'
        })
      ]
    }),
    job('Job đề xuất kỹ năng (24h)', 'domain/jobs/handlers/TaxonomyProposalJobHandler.ts', {
      symbols: ['handle'],
      does: 'Mỗi 24 giờ: gom các từ "không khớp kỹ năng nào" trong mọi CV / JD, từ nào xuất hiện nhiều thì tạo kỹ năng mới ở trạng thái chờ admin duyệt.',
      how: [
        'Lấy `unmappedTerms` từ cả CV và JD, chuẩn hoá để "ReactJS" (CV) và "React.js" (JD) gộp làm một; bỏ từ quá ngắn.',
        'Đếm số lần xuất hiện; từ đã có đề xuất đang chờ thì cộng dồn số lần thay vì tạo trùng.',
        'Tạo `SkillNode` mới trạng thái `PENDING_REVIEW` với bí danh là từ đó.'
      ],
      note: 'Kỹ năng chờ duyệt KHÔNG được dùng để khớp cho tới khi admin bấm Duyệt.'
    })
  ]
};
