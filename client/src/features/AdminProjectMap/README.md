| [`treeUtils.ts`](treeUtils.ts) | Hàm thuần thao tác trên cây sơ đồ: biến chức năng thành nút gốc, tìm đường đi từ gốc tới một ô, lấy mọi id có con (để mở tất cả), tìm kiếm theo tên bước / file / hàm / mô tả. |

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Màn hình admin "Sơ đồ luồng chức năng" (trang `pages/AdminProjectMapPage.tsx`, route `/admin/project-map`): xem luồng từng chức năng dạng mind-map, bấm ô để mở rộng và mở popup chi tiết kéo thả được (file / hàm / tác dụng). Dữ liệu lấy từ API `GET /api/v1/admin/project-map` (nội dung khai báo ở backend `src/services/project-map/flows/`).

## Các file

| File | Tác dụng |
|---|---|
| [`DetailPopup.tsx`](DetailPopup.tsx) | Khung popup nổi (không chặn sơ đồ phía sau) chứa chi tiết của ô đang chọn trên sơ đồ luồng: kéo thả bằng thanh tiêu đề để dời đi chỗ khác (không kéo ra khỏi màn hình), nút × hoặc phím Esc để đóng. |
| [`FeatureSidebar.tsx`](FeatureSidebar.tsx) | Cột trái của trang sơ đồ: ô tìm kiếm (tên bước, file, hàm, endpoint) và danh sách chức năng chia theo nhóm Người dùng / Phỏng vấn / Quản trị / Hệ thống. |
| [`layerStyles.ts`](layerStyles.ts) | Nhãn (key từ điển VI/EN), giải thích cho người mới ("tầng này là gì") và kiểu (lớp Tailwind tĩnh, chỉ đen - trắng - xám) cho từng tầng kiến trúc trên sơ đồ luồng: độ đậm của vạch trái giảm dần từ giao diện → API → xử lý → dữ liệu. |
| [`layoutTree.ts`](layoutTree.ts) | Tính toạ độ cho sơ đồ mind-map nằm ngang (gốc bên trái, nhánh con bên phải, cha căn giữa theo các con) và đường cong nối các ô. Hàm thuần, chỉ tính cho các nhánh đang mở. |
| [`layoutTree.test.ts`](layoutTree.test.ts) | Kiểm thử hàm dàn trang mind-map: chỉ hiện nhánh đang mở, cha căn giữa theo con, cột theo độ sâu, đường nối cha → con. |
| [`MindMapCanvas.tsx`](MindMapCanvas.tsx) | Vẽ sơ đồ mind-map của một chức năng (đen - trắng): ô chữ nhật theo tầng, đường cong nối cha → con, nút mở / thu gọn nhánh có hiệu ứng (ô mới trượt ra, ô bị thu gọn mờ dần về ô cha, ô còn lại và đường nối di chuyển mượt), kéo nền để di chuyển, phóng to / thu nhỏ, tự cuộn tới ô được chọn. |
| [`NodeDetailPanel.tsx`](NodeDetailPanel.tsx) | Nội dung chi tiết của ô đang chọn trên sơ đồ (hiện trong popup kéo thả DetailPopup), viết cho người mới vào dự án: tầng này là gì, bước này làm gì, làm như thế nào (các ý đánh số), lưu ý, rồi đến file (sao chép được), hàm xử lý, endpoint, tác dụng của file (lấy từ dòng "Tác dụng") và các bước tiếp theo. Ô gốc: tóm tắt + cách đọc sơ đồ. |
| [`treeUtils.ts`](treeUtils.ts) | Hàm thuần thao tác trên cây sơ đồ: biến chức năng thành nút gốc, tìm đường đi từ gốc tới một ô, lấy mọi id có con (để mở tất cả), tìm kiếm theo tên bước / file / hàm / mô tả. |
| [`treeUtils.test.ts`](treeUtils.test.ts) | Kiểm thử tiện ích cây sơ đồ: tìm đường đi, lấy id mở được, tìm kiếm không dấu theo file / hàm / mô tả. |
| [`types.ts`](types.ts) | Kiểu dữ liệu sơ đồ luồng chức năng (bản sao của backend services/project-map/flow-types.ts, phần trả về client). |
| [`useProjectMap.ts`](useProjectMap.ts) | Hook tải sơ đồ luồng chức năng từ API admin (trạng thái tải, lỗi, tải lại). |
