# `src/services/project-map/flows/admin/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mỗi file khai báo luồng của MỘT chức năng nhóm QUẢN TRỊ (người dùng, số liệu, prompt, cây kỹ năng, danh mục, Fit policy, ngân hàng câu hỏi, blueprint, sơ đồ luồng) trên sơ đồ `/admin/project-map`. Tên file = mã chức năng (`id`). Thứ tự hiển thị do mảng trong `../admin-flows.ts` quyết định.

## Các file

| File | Tác dụng |
|---|---|
| [`admin-blueprints.ts`](admin-blueprints.ts) | Luồng "Admin: blueprint phỏng vấn" trên sơ đồ: trang /admin/blueprints tạo / sửa / công bố / lưu trữ "khung đề" theo vị trí + cấp độ; bản đã công bố được bộ chọn câu hỏi của phiên thủ công đọc. |
| [`admin-avatar-server.ts`](admin-avatar-server.ts) | Luồng "Admin: máy GPU người phỏng vấn ảo" trên sơ đồ (AVATAR-1): admin xem trạng thái và bật / tắt máy GPU L4 cố định trên Google Cloud ngay trên giao diện web, không cần vào Google Cloud Console. |
| [`admin-fit-policy.ts`](admin-fit-policy.ts) | Luồng "Admin: bộ trọng số Fit" trên sơ đồ: trang /admin/fit-policy sửa trọng số chấm độ phù hợp và bật / tắt luật lint CV theo vòng DRAFT → PUBLISHED → ARCHIVED; bản đang công bố được dùng mỗi lần chấm Fit. |
| [`admin-metrics.ts`](admin-metrics.ts) | Luồng "Admin: số liệu thống kê" trên sơ đồ: trang /admin/metrics xem số người dùng theo trạng thái, số phiên theo trạng thái và lượng token AI trong một khoảng ngày. |
| [`admin-project-map.ts`](admin-project-map.ts) | Luồng "Admin: sơ đồ luồng chức năng" trên sơ đồ (chính trang này): giao diện mind-map, API trả JSON đã sinh sẵn, và quy trình sinh / kiểm tra dữ liệu sơ đồ lúc phát triển. |
| [`admin-question-bank.ts`](admin-question-bank.ts) | Luồng "Admin: ngân hàng câu hỏi" trên sơ đồ: trang /admin/question-bank thêm / sửa câu hỏi song ngữ, AI soạn nháp, AI rà soát 5 tiêu chí, công bố (kiểm tra điều kiện) và cho nghỉ; mọi thao tác ghi có audit log. |
| [`admin-role-level-tech.ts`](admin-role-level-tech.ts) | Luồng "Admin: vị trí / cấp độ / công nghệ" trên sơ đồ: trang /admin/taxonomy thêm / sửa / xoá danh mục; ba bộ API /roles, /levels, /technologies dùng chung một khuôn (xem ai cũng được, ghi chỉ ADMIN, xoá mềm, có audit). |
| [`admin-skill-taxonomy.ts`](admin-skill-taxonomy.ts) | Luồng "Admin: cây kỹ năng" trên sơ đồ: trang /admin/skill-taxonomy tìm, sửa, duyệt kỹ năng; service ghi audit và làm mới cache của SkillNormalizer; job 24h đề xuất kỹ năng mới từ các từ không khớp trong CV / JD. |
| [`admin-system-prompts.ts`](admin-system-prompts.ts) | Luồng "Admin: system prompt cho AI" trên sơ đồ: trang /admin/system-prompts lọc, tạo bản nháp, công bố, quay lại bản cũ; service quản lý phiên bản prompt. Mỗi bước có mô tả làm gì, làm thế nào. |
| [`admin-users.ts`](admin-users.ts) | Luồng "Admin: quản lý người dùng" trên sơ đồ: trang /admin/users xem danh sách tài khoản (tìm kiếm, lọc, phân trang), khoá / mở khoá có hộp thoại xác nhận và ghi audit log trong cùng transaction. |
