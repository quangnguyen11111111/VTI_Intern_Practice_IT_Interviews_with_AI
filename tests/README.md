# `tests/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Kiểm thử BACKEND (vitest). Chia thư mục theo module giống src/services.

**Quy ước đặt tên:** Hậu tố cho biết loại test: `.unit.test.ts` (một hàm/class), `.integration.test.ts` (có DB thật trong bộ nhớ + API), `.contract.test.ts` (kiểm hợp đồng/định dạng).

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`admin/`](admin/README.md) | Test chức năng quản trị. |
| [`ai/`](ai/README.md) | Test phần gọi AI, bảo vệ dữ liệu gửi AI, system prompt, báo cáo token. |
| [`auth/`](auth/README.md) | Test đăng nhập, phân quyền, Google, quên mật khẩu, hồ sơ. |
| [`fit/`](fit/README.md) | Test đánh giá độ phù hợp CV ↔ JD và CV theo JD. |
| [`fixtures/`](fixtures/README.md) | Dữ liệu mẫu dạng file (không phải code). |
| [`helpers/`](helpers/README.md) | Code hỗ trợ viết test: dữ liệu mẫu, hàm tạo dữ liệu nhanh, AI giả. |
| [`intake/`](intake/README.md) | Test tiếp nhận và bóc tách JD/CV. |
| [`interview/`](interview/README.md) | Test vòng đời phiên phỏng vấn và hội thoại theo lượt. |
| [`project-map/`](project-map/README.md) | Test sơ đồ luồng chức năng: hàm dựng sơ đồ và việc sơ đồ còn khớp mã nguồn. |
| [`question-bank/`](question-bank/README.md) | Test ngân hàng câu hỏi. |
| [`security/`](security/README.md) | Test bảo mật: header, rate limit, hạn mức, log, biến môi trường, CI. |
| [`selection/`](selection/README.md) | Test chọn câu hỏi và lập kế hoạch phỏng vấn. |
| [`speech/`](speech/README.md) | Test phỏng vấn bằng giọng nói. |
| [`taxonomy/`](taxonomy/README.md) | Test cây kỹ năng và danh mục. |

## Các file

| File | Tác dụng |
|---|---|
| [`tsconfig.json`](tsconfig.json) |  |
