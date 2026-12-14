# `src/services/project-map/flows/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Khai báo VIẾT TAY luồng của từng chức năng để vẽ sơ đồ ở trang admin `/admin/project-map`, kèm lời giải thích cho người mới vào dự án. "Tác dụng chung của file" thì KHÔNG viết ở đây: lấy tự động từ dòng `// Tác dụng:` đầu mỗi file.

**Mỗi bước gồm:**

- `title`, tầng (`page`, `hook`, `apiClient`, `route`, `controller`, `service`, `model`…), `file`, `symbols` (tên hàm / class).
- `does` (BẮT BUỘC, ≤ 160 ký tự): bước này làm gì trong luồng, viết cho người mới, hiện ngay trên ô.
- `how` (nên có với bước có logic): các ý "làm như thế nào" theo thứ tự xử lý, hiện dạng danh sách đánh số.
- `note` (tuỳ chọn): lưu ý, điều dễ nhầm, quy ước.

**Thêm / sửa một luồng:**

1. Mở `<nhóm>/<mã-chức-năng>.ts` (VD `user/auth.ts`). Dùng các hàm trong `helpers.ts`; đường dẫn client tính từ `client/src/`, backend tính từ `src/`.
2. Chức năng mới: tạo file mới trong thư mục nhóm (export `flow`, `id` kebab-case không trùng), thêm vào mảng của `<nhóm>-flows.ts`, cập nhật README của thư mục nhóm.
3. Viết `does` / `how` sau khi ĐỌC code thật của hàm, không đoán.
4. Chạy `npm run project-map:generate` (trong `backend/`). Script báo lỗi nếu file / hàm / endpoint không tồn tại hoặc bước thiếu `does`.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`user/`](user/README.md) | Luồng các chức năng nhóm NGƯỜI DÙNG (tài khoản, hồ sơ, tải JD/CV, báo cáo độ phù hợp, CV theo JD, Đối chiếu CV & JD), mỗi chức năng một file. |
| [`interview/`](interview/README.md) | Luồng các chức năng nhóm PHỎNG VẤN (chuẩn bị phiên, sinh câu hỏi, hội thoại theo lượt, giọng nói, chấm điểm, lịch sử, bài thi cũ), mỗi chức năng một file. |
| [`admin/`](admin/README.md) | Luồng các chức năng nhóm QUẢN TRỊ (người dùng, số liệu, prompt, cây kỹ năng, danh mục, Fit policy, ngân hàng câu hỏi, blueprint, sơ đồ luồng), mỗi chức năng một file. |
| [`system/`](system/README.md) | Luồng các chức năng nhóm HỆ THỐNG (khởi động, chuỗi bảo vệ request, Outbox + job nền, lớp AI, script bảo trì), mỗi chức năng một file. |

## Các file

| File | Tác dụng |
|---|---|
| [`admin-flows.ts`](admin-flows.ts) | Danh sách luồng các chức năng QUẢN TRỊ (người dùng, số liệu, prompt, cây kỹ năng, danh mục, Fit policy, ngân hàng câu hỏi, blueprint, sơ đồ luồng). Mỗi chức năng một file trong thư mục `admin/`; thứ tự trong mảng = thứ tự hiển thị trên sơ đồ. |
| [`helpers.ts`](helpers.ts) | Hàm viết tắt để khai báo luồng cho gọn: mỗi hàm tạo một bước (FlowStepSpec) theo tầng (trang, hook, API client, route, controller, service, model...). Đường dẫn tính từ thư mục backend/. |
| [`index.ts`](index.ts) | Gom toàn bộ khai báo luồng theo thứ tự hiển thị trên sơ đồ (Người dùng → Phỏng vấn → Admin → Hệ thống). Mỗi chức năng một file `flows/<nhóm>/<mã>.ts`; thêm chức năng mới thì tạo file đó, thêm vào file nhóm tương ứng rồi chạy `npm run project-map:generate`. |
| [`interview-flows.ts`](interview-flows.ts) | Danh sách luồng các chức năng PHỎNG VẤN (chuẩn bị phiên, sinh câu hỏi, hội thoại theo lượt, giọng nói, chấm điểm, lịch sử, luồng bài thi cũ). Mỗi chức năng một file trong thư mục `interview/`; thứ tự trong mảng = thứ tự hiển thị trên sơ đồ. |
| [`system-flows.ts`](system-flows.ts) | Danh sách luồng các phần HỆ THỐNG chạy ngầm (khởi động, lớp bảo vệ request, outbox + job nền, lớp AI, script bảo trì). Mỗi chức năng một file trong thư mục `system/`; thứ tự trong mảng = thứ tự hiển thị trên sơ đồ. |
| [`user-flows.ts`](user-flows.ts) | Danh sách luồng các chức năng phía NGƯỜI DÙNG (tài khoản, hồ sơ, tải JD/CV, báo cáo độ phù hợp, CV theo JD, Đối chiếu CV & JD). Mỗi chức năng một file trong thư mục `user/`; thứ tự trong mảng = thứ tự hiển thị trên sơ đồ. |
