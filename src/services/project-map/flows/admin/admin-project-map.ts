// Tác dụng: Luồng "Admin: sơ đồ luồng chức năng" trên sơ đồ (chính trang này): giao diện mind-map, API trả JSON
//   đã sinh sẵn, và quy trình sinh / kiểm tra dữ liệu sơ đồ lúc phát triển.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, group, hook, page, route, script, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'admin-project-map',
  title: 'Admin: sơ đồ luồng chức năng',
  group: 'ADMIN',
  summary:
    'Chính trang bạn đang xem. Thứ tự các bước và phần mô tả "làm gì / làm như thế nào" được viết tay trong `src/services/project-map/flows/<nhóm>/<chức năng>.ts`; "tác dụng chung của file" lấy tự động từ dòng `// Tác dụng:` đầu mỗi file. Script `npm run project-map:generate` kiểm tra mọi file / hàm / endpoint còn tồn tại rồi ghi ra một file JSON; server chỉ việc trả file JSON đó. Một test sẽ fail nếu ai đó sửa code mà quên cập nhật sơ đồ.',
  children: [
    page('Trang /admin/project-map', 'pages/AdminProjectMapPage.tsx', {
      symbols: ['AdminProjectMapPage'],
      does: 'Trang toàn màn hình: danh sách chức năng, sơ đồ và popup chi tiết kéo thả được. Ghi chức năng + ô đang xem lên URL (`?f=…&n=…`) để gửi link.',
      how: [
        'Bấm một ô: chọn ô đó, mở popup chi tiết, mở nhánh con và cuộn để thấy các bước mới; popup đang mở ô khác thì chuyển sang ô mới.',
        'Bấm lại đúng ô đang hiện trong popup (hoặc nút ×, phím Esc) thì đóng popup; thu gọn nhánh bằng nút tròn bên phải ô (ô đang chọn nằm trong nhánh bị thu gọn thì chuyển chọn lên ô thu gọn).',
        'Có nút mở tất cả / thu gọn, phóng to / thu nhỏ, chú giải, ẩn / hiện cột danh sách (nhớ trong localStorage).'
      ],
      children: [
        component('Danh sách chức năng + tìm kiếm', 'features/AdminProjectMap/FeatureSidebar.tsx', {
          symbols: ['FeatureSidebar'],
          does: 'Cột trái: chức năng chia 4 nhóm (Người dùng / Phỏng vấn / Quản trị / Hệ thống); gõ ô tìm kiếm thì đổi thành danh sách kết quả.',
          note: 'Tìm không dấu trên tên bước, file, hàm, endpoint, mô tả "làm gì / làm như thế nào" và tác dụng file.'
        }),
        component('Sơ đồ mind-map', 'features/AdminProjectMap/MindMapCanvas.tsx', {
          symbols: ['MindMapCanvas'],
          does: 'Vẽ các ô và đường nối của chức năng đang chọn; mỗi ô ghi tên bước, câu "làm gì" và file / endpoint. Mở / thu gọn có hiệu ứng mượt.',
          how: [
            'Toạ độ tính bằng `layoutMindMap`; ô vẽ bằng thẻ HTML đặt tuyệt đối, đường nối vẽ bằng SVG.',
            'Ô mới xuất hiện trượt ra từ ô cha; ô bị thu gọn được giữ thêm một nhịp để mờ dần về ô cha rồi mới gỡ.',
            'Kéo nền để di chuyển; phóng to / thu nhỏ bằng `transform: scale`.'
          ],
          children: [
            component('Tính toạ độ cây', 'features/AdminProjectMap/layoutTree.ts', {
              symbols: ['layoutMindMap'],
              does: 'Hàm thuần: xếp cây nằm ngang (gốc bên trái, mỗi cấp một cột), ô cha căn giữa theo khối các ô con, tạo đường cong nối; chỉ tính các nhánh đang mở.'
            }),
            component('Màu / nhãn theo tầng', 'features/AdminProjectMap/layerStyles.ts', {
              symbols: ['LAYER_STYLES'],
              does: 'Bảng tra cho từng tầng (trang, hook, route, service…): key từ điển của nhãn và lời giải thích cho người mới (VI/EN), nơi nằm trong dự án, độ đậm vạch trái.'
            })
          ]
        }),
        component('Popup chi tiết kéo thả', 'features/AdminProjectMap/DetailPopup.tsx', {
          symbols: ['DetailPopup'],
          does: 'Khung nổi trên sơ đồ (không chặn thao tác phía sau): kéo thanh tiêu đề để dời chỗ, không kéo ra khỏi màn hình; nút × / Esc để đóng.',
          note: 'Vị trí đã kéo được giữ khi chuyển sang ô khác hoặc đóng rồi mở lại (trong lần xem trang đó).',
          children: [
            component('Chi tiết ô đang chọn', 'features/AdminProjectMap/NodeDetailPanel.tsx', {
              symbols: ['NodeDetailPanel'],
              does: 'Nội dung popup: tầng này là gì, bước này làm gì, làm như thế nào (đánh số), lưu ý, endpoint, file (chép được), hàm, tác dụng chung của file, các bước tiếp theo.'
            })
          ]
        }),
        hook('Tải sơ đồ', 'features/AdminProjectMap/useProjectMap.ts', {
          symbols: ['useProjectMap'],
          does: 'Tải sơ đồ một lần khi mở trang, giữ trạng thái đang tải / lỗi, có hàm tải lại.',
          children: [
            apiClient('API sơ đồ', 'services/api/adminProjectMapApi.ts', {
              symbols: ['getProjectMap'],
              does: 'Gọi GET /admin/project-map.',
              children: [
                route('admin-project-map.route.ts', '/admin/project-map', 'GET', '/', {
                  does: 'Cửa vào lấy sơ đồ: chỉ ADMIN, không nhận tham số nào.',
                  note: 'Dữ liệu sơ đồ lộ cấu trúc code nên chỉ trả qua API admin, không đóng gói vào file JS public của client.',
                  children: [
                    controller('Trả sơ đồ', 'controllers/admin-project-map.controller.ts', {
                      symbols: ['getProjectMap'],
                      does: 'Gọi `ProjectMapService.getMap()` và trả `{ success, message, data }`.',
                      children: [
                        service('Đọc JSON đã sinh', 'services/project-map/ProjectMapService.ts', {
                          symbols: ['getMap'],
                          does: 'Trả nội dung `project-map.generated.json` (import tĩnh). Server không đọc mã nguồn lúc chạy, nên production vẫn hoạt động.'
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
    group(
      'Sinh dữ liệu sơ đồ (lúc phát triển)',
      [
        script('npm run project-map:generate', 'scripts/generate-project-map.ts', {
          does: 'Dựng sơ đồ từ các file khai báo, báo lỗi nếu có chỗ lệch code, không lỗi thì ghi `project-map.generated.json`. Thêm `--check` để chỉ kiểm tra.',
          how: [
            'Gọi `buildProjectMapFromDisk()`; có lỗi thì in từng lỗi kèm id ô và thoát với mã 1 (không ghi file).',
            '`--check`: so JSON vừa dựng với file đã commit; khác nhau thì báo cần chạy lại generate.',
            'Không có `--check`: chỉ ghi file khi nội dung thật sự thay đổi.'
          ],
          note: 'Bắt buộc chạy lại sau khi: sửa file trong `flows/`; đổi tên / xoá file, hàm, endpoint có trên sơ đồ; sửa dòng "Tác dụng" của file có trên sơ đồ. Test `project-map-sync.contract.test.ts` fail nếu quên.',
          children: [
            service('Dựng sơ đồ, kiểm tra file / hàm', 'services/project-map/project-map-builder.ts', {
              symbols: ['buildProjectMap', 'readFileDescription', 'hasSymbolDeclaration'],
              does: 'Hàm thuần biến khai báo thành sơ đồ: gán id cho từng ô, đọc dòng "Tác dụng" của file, kiểm tra file / hàm / route có thật và mỗi bước có mô tả "làm gì".',
              how: [
                'Id ô theo vị trí: `<chức năng>.<i>.<j>…`.',
                '`readFileDescription`: đọc dòng 1 `// Tác dụng:` và các dòng tiếp `//   …`.',
                '`hasSymbolDeclaration`: tìm khai báo hàm / class / biến / method tên đó; route thì tìm `router.<method>("<path>"`.',
                'Mọi sai lệch (thiếu file, thiếu hàm, thiếu "Tác dụng", thiếu / quá dài "does"…) được gom vào danh sách lỗi, không ném lỗi giữa chừng.'
              ]
            }),
            service('Khai báo luồng (viết tay)', 'services/project-map/flows/index.ts', {
              symbols: ['PROJECT_FLOWS'],
              does: 'Danh sách tất cả chức năng theo thứ tự hiển thị, gom từ 4 file nhóm (`user-flows.ts`, `interview-flows.ts`, `admin-flows.ts`, `system-flows.ts`).',
              how: [
                'Mỗi chức năng là một file `flows/<nhóm>/<mã-chức-năng>.ts` export `flow`.',
                'Thêm chức năng mới: tạo file trong thư mục nhóm, thêm vào mảng của file nhóm, chạy `npm run project-map:generate`.',
                'Viết bước bằng các hàm ngắn trong `helpers.ts` (`page`, `route`, `service`…), mỗi bước bắt buộc có `does`, nên có `how`.'
              ]
            }),
            service('Kiểu dữ liệu sơ đồ', 'services/project-map/flow-types.ts', {
              symbols: ['FLOW_LAYERS'],
              does: 'Định nghĩa danh sách tầng, nhóm chức năng, kiểu của một bước khai báo (title, file, symbols, does, how, note…) và kiểu sơ đồ trả cho client.'
            })
          ]
        })
      ],
      { does: 'Phần chạy lúc phát triển (không chạy trên server): biến khai báo viết tay thành file JSON và đảm bảo nó luôn khớp code.' }
    )
  ]
};
