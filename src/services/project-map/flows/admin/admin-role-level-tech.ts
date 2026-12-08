// Tác dụng: Luồng "Admin: vị trí / cấp độ / công nghệ" trên sơ đồ: trang /admin/taxonomy thêm / sửa / xoá danh mục;
//   ba bộ API /roles, /levels, /technologies dùng chung một khuôn (xem ai cũng được, ghi chỉ ADMIN, xoá mềm, có audit).
import { FeatureFlowSpec, FlowStepSpec } from '../../flow-types';
import { apiClient, component, controller, group, hook, model, page, repository, route, service, validator } from '../helpers';

/** Ba file route danh mục có cùng hình dạng: GET / (danh sách) + các route ghi cho ADMIN. */
const catalogRoute = (
  file: string,
  mount: string,
  controllerFile: string,
  names: [string, string, string, string],
  what: string
): FlowStepSpec =>
  route(file, mount, 'GET', '/', {
    does: `Cửa vào danh sách ${what} (đăng nhập là xem được). Cùng file còn các route thêm / sửa / xoá chỉ dành cho ADMIN.`,
    note: 'Cùng file còn: GET /:id · POST / · PUT /:id · DELETE /:id. Route ghi có `authorize("ADMIN")`.',
    children: [
      validator('Kiểm tra query / body', 'validators/taxonomy.validator.ts', {
        symbols: ['taxonomyCreateSchema'],
        does: 'Schema dùng chung cho cả ba danh mục: kiểm tra mã, tên, mô tả, trạng thái khi tạo / sửa, và tham số lọc / phân trang khi xem.'
      }),
      controller('Controller CRUD', `controllers/${controllerFile}`, {
        symbols: names,
        does: `Bốn handler xem / thêm / sửa / xoá ${what}; handler ghi truyền id admin và \`requestId\` xuống service để ghi audit.`
      })
    ]
  });

const catalogService = (title: string, file: string, symbol: string, repo: [string, string, string], modelTitle: string, modelFile: string, what: string, modelDoes: string): FlowStepSpec =>
  service(title, file, {
    symbols: [symbol],
    does: `Nghiệp vụ ${what}: danh sách có lọc / phân trang, xem một mục, thêm, sửa, xoá; mọi thao tác ghi bọc trong \`runAuditedMutation\`.`,
    how: [
      'Thêm / sửa: ghi kèm audit log trong cùng transaction (mã là duy nhất nhờ unique index của collection).',
      'Xoá là xoá MỀM (`softDelete`, chuyển trạng thái), không xoá hẳn, để các phiên / câu hỏi cũ đang trỏ tới vẫn còn đọc được.'
    ],
    children: [
      repository(repo[0], repo[1], { symbols: [repo[2]], does: `Đọc / ghi collection ${what} trong MongoDB, kể cả xoá mềm.` }),
      model(modelTitle, modelFile, { does: modelDoes })
    ]
  });

export const flow: FeatureFlowSpec = {
  id: 'admin-role-level-tech',
  title: 'Admin: vị trí / cấp độ / công nghệ',
  group: 'ADMIN',
  summary:
    'Trang /admin/taxonomy quản lý ba danh mục nền: vị trí công việc (Frontend, Backend, Tester…), cấp độ (Fresher, Junior…), công nghệ (React, Node.js…). Chúng là các ô chọn ở tab thủ công của /setup và là nhãn để lọc ngân hàng câu hỏi, blueprint. Khác với "cây kỹ năng": danh mục này dùng cho cấu hình phiên, còn cây kỹ năng dùng để hiểu nội dung CV / JD.',
  children: [
    page('Trang /admin/taxonomy', 'pages/AdminRoleLevelTechPage.tsx', {
      does: 'Màn hình chọn loại danh mục (vị trí / cấp độ / công nghệ) rồi hiện bảng các mục với nút thêm, sửa, xoá.',
      children: [
        component('Bảng danh mục', 'features/AdminRoleLevelTech/components/TaxonomyTable.tsx', {
          symbols: ['TaxonomyTable'],
          does: 'Bảng các mục của loại danh mục đang chọn: mã, tên, trạng thái; mỗi dòng có nút Sửa và Xoá.'
        }),
        component('Form thêm / sửa', 'features/AdminRoleLevelTech/components/TaxonomyFormModal.tsx', {
          symbols: ['TaxonomyFormModal'],
          does: 'Hộp thoại nhập mã, tên, mô tả, trạng thái để thêm mới hoặc sửa một mục.'
        }),
        hook('Tải danh sách', 'features/AdminRoleLevelTech/hooks/useTaxonomyList.ts', {
          symbols: ['useTaxonomyList'],
          does: 'Tải danh sách của loại danh mục đang chọn (gọi đúng API /roles, /levels hoặc /technologies).'
        }),
        hook('Thêm / sửa / xoá', 'features/AdminRoleLevelTech/hooks/useTaxonomyMutations.ts', {
          symbols: ['useTaxonomyMutations'],
          does: 'Gửi thao tác thêm / sửa / xoá rồi tải lại danh sách.',
          children: [
            apiClient('API danh mục', 'services/api/adminRoleLevelTechApi.ts', {
              symbols: ['list', 'create', 'update', 'remove'],
              does: 'Bốn hàm chung, nhận loại danh mục làm tham số để gọi `/roles`, `/levels` hoặc `/technologies`.',
              children: [
                catalogRoute('role.route.ts', '/roles', 'role.controller.ts', ['getRoles', 'createRole', 'updateRole', 'deleteRole'], 'vị trí công việc'),
                catalogRoute('level.route.ts', '/levels', 'level.controller.ts', ['getLevels', 'createLevel', 'updateLevel', 'deleteLevel'], 'cấp độ'),
                catalogRoute(
                  'technology.route.ts',
                  '/technologies',
                  'technology.controller.ts',
                  ['getTechnologies', 'createTechnology', 'updateTechnology', 'deleteTechnology'],
                  'công nghệ'
                )
              ]
            })
          ]
        })
      ]
    }),
    group(
      'Service & dữ liệu',
      [
        catalogService(
          'Vị trí',
          'services/catalog/RoleService.ts',
          'RoleService',
          ['Repo vị trí', 'repositories/role.repository.ts', 'RoleRepository'],
          'Vị trí',
          'models/role.model.ts',
          'vị trí công việc',
          'Collection `Role`: mã, tên, mô tả, trạng thái của mỗi vị trí công việc.'
        ),
        catalogService(
          'Cấp độ',
          'services/catalog/LevelService.ts',
          'LevelService',
          ['Repo cấp độ', 'repositories/level.repository.ts', 'LevelRepository'],
          'Cấp độ',
          'models/level.model.ts',
          'cấp độ',
          'Collection `Level`: mã, tên, trạng thái; bộ chọn câu hỏi dùng mã cấp độ để suy ra độ khó và cấp độ lân cận.'
        ),
        catalogService(
          'Công nghệ',
          'services/catalog/TechnologyService.ts',
          'TechnologyService',
          ['Repo công nghệ', 'repositories/technology.repository.ts', 'TechnologyRepository'],
          'Công nghệ',
          'models/technology.model.ts',
          'công nghệ',
          'Collection `Technology`: mã, tên, các vị trí dùng công nghệ này (`roles`) để lọc theo vị trí ở trang setup.'
        )
      ],
      { does: 'Phía server: ba service giống nhau về khuôn, mỗi cái một repository và một collection.' }
    )
  ]
};
