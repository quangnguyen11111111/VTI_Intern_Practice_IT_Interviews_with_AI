# `src/services/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** NGHIỆP VỤ chính của hệ thống, chia theo module (mỗi thư mục con là một mảng chức năng).

**Quy ước đặt tên:** Mỗi module một thư mục; file chứa class đặt tên PascalCase theo tên class (`FitEngine.ts`), file chỉ chứa hàm đặt kebab-case (`prompt-security.ts`).

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`admin/`](admin/README.md) | Nghiệp vụ dành cho quản trị viên: thống kê, quản lý người dùng. |
| [`ai/`](ai/README.md) | Mọi thứ liên quan tới gọi AI: tạo prompt (có số phiên bản), bảo mật prompt, kiểm tra kết quả AI, thử lại khi lỗi, "cầu dao" tạm ngắt AI, quản lý system prompt. |
| [`audit/`](audit/README.md) | Ghi nhật ký kiểm toán (audit log) cho các thao tác quan trọng. |
| [`auth/`](auth/README.md) | Tài khoản: đăng ký, đăng nhập, Google, refresh token, đổi/quên mật khẩu, hồ sơ cá nhân. |
| [`catalog/`](catalog/README.md) | Danh mục dùng chung do admin quản lý: vị trí công việc (role), cấp độ (level), công nghệ (technology). |
| [`conversation/`](conversation/README.md) | Phỏng vấn HỘI THOẠI theo lượt: chấm từng câu trả lời (0 token), quyết định hỏi nối tiếp / sang câu mới / kết thúc, lời dẫn của người phỏng vấn. |
| [`discovery/`](discovery/README.md) | Phát hiện kỹ năng thật sự thể hiện qua câu trả lời (xác nhận / thổi phồng / ẩn) – không gọi AI. |
| [`email/`](email/README.md) | Gửi email (mã OTP quên mật khẩu) qua SMTP. |
| [`fit/`](fit/README.md) | Đánh giá ĐỘ PHÙ HỢP CV ↔ JD: chấm điểm, phân loại lỗ hổng, kiểm tra chất lượng CV, CV theo JD, chống bịa đặt khi AI viết lại CV. |
| [`intake/`](intake/README.md) | Tiếp nhận JD/CV: kiểm tra file có đọc được không, làm sạch thông tin cá nhân, bóc tách thành dữ liệu có cấu trúc (cache theo hash). |
| [`interfaces/`](interfaces/README.md) | Khai báo interface cho các service (dùng làm token khi inject qua DI). |
| [`interview/`](interview/README.md) | Vòng đời PHIÊN PHỎNG VẤN: luồng Outbox mới (InterviewWorkflowService + InterviewOperationProcessor) và luồng cũ InterviewService (@deprecated, chưa gỡ). |
| [`project-map/`](project-map/README.md) | SƠ ĐỒ LUỒNG CHỨC NĂNG cho trang admin: khai báo luồng từng chức năng, dựng cây có mô tả file tự động, kiểm tra còn khớp code. |
| [`question/`](question/README.md) | Quản trị ngân hàng câu hỏi (thêm/sửa/duyệt, AI soạn nháp, AI rà soát) và blueprint phỏng vấn. |
| [`quota/`](quota/README.md) | Hạn mức sử dụng mỗi ngày: số phiên phỏng vấn, số lần tải JD/CV, số lần chuyển giọng nói thành chữ (giữ chỗ → xác nhận → hoàn lại). |
| [`retention/`](retention/README.md) | Dọn dữ liệu cũ theo chính sách lưu trữ (mặc định tắt, bật bằng RETENTION_MUTATION_ENABLED). |
| [`selection/`](selection/README.md) | CHỌN CÂU HỎI cho phiên phỏng vấn: lọc ngân hàng câu hỏi theo JD/CV, xếp hạng, lập kế hoạch 5 giai đoạn, lập lại kế hoạch theo câu trả lời, câu hỏi dự phòng khi AI lỗi. |
| [`avatar/`](avatar/README.md) | Người phỏng vấn ảo cho phòng gọi video (CALL-1): kết nối WebRTC tới máy GPU (Ditto, API kiểu LiveTalking), đọc câu đang hỏi bằng Cloud TTS để avatar nhép môi, gật đầu khi ứng viên ngừng ý. |
| [`speech/`](speech/README.md) | Phỏng vấn bằng GIỌNG NÓI: chuyển file ghi âm thành chữ (không lưu audio, không log bản chữ). |
| [`taxonomy/`](taxonomy/README.md) | CÂY KỸ NĂNG: chuẩn hoá tên kỹ năng (bí danh, gõ sai), quản lý kỹ năng. |
