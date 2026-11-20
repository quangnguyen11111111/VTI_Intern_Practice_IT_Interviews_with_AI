# `src/validators/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Schema zod kiểm tra dữ liệu gửi lên (body, query, params). Được dùng qua middleware validate.

**Quy ước đặt tên:** `ten-nhom.validator.ts`.

## Các file

| File | Tác dụng |
|---|---|
| [`admin.validator.ts`](admin.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho các API quản trị (/admin/users, ...). Sai thì trả lỗi 400. |
| [`auth.validator.ts`](auth.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho đăng ký, đăng nhập, đổi/quên mật khẩu, refresh token. Sai thì trả lỗi 400. |
| [`common.validator.ts`](common.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho các kiểu dùng chung (ObjectId, phân trang, chuỗi song ngữ, ...). Sai thì trả lỗi 400. |
| [`fit-policy.validator.ts`](fit-policy.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API admin sửa bộ trọng số Fit. Sai thì trả lỗi 400. |
| [`fit.validator.ts`](fit.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API đánh giá độ phù hợp và CV theo JD. Sai thì trả lỗi 400. |
| [`intake.validator.ts`](intake.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API tải và sửa JD/CV. Sai thì trả lỗi 400. |
| [`interview-blueprint.validator.ts`](interview-blueprint.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API admin quản lý blueprint phỏng vấn. Sai thì trả lỗi 400. |
| [`interview.validator.ts`](interview.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API phỏng vấn (tạo phiên, trả lời lượt, nộp bài, ...). Sai thì trả lỗi 400. |
| [`profile.validator.ts`](profile.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API hồ sơ cá nhân. Sai thì trả lỗi 400. |
| [`question-bank.validator.ts`](question-bank.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API admin ngân hàng câu hỏi. Sai thì trả lỗi 400. |
| [`skill-node.validator.ts`](skill-node.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API admin cây kỹ năng. Sai thì trả lỗi 400. |
| [`taxonomy.validator.ts`](taxonomy.validator.ts) | Schema zod kiểm tra dữ liệu gửi lên (body/query/params) cho API danh mục vai trò / cấp độ / công nghệ. Sai thì trả lỗi 400. |
