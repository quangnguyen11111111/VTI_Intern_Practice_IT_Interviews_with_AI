# `src/models/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Định nghĩa cấu trúc các bảng (collection) MongoDB bằng Mongoose: trường, kiểu, index.

**Quy ước đặt tên:** `ten-thuc-the.model.ts`; mỗi file có interface `I<Tên>` + schema `timestamps: true` + index + `export default`.

## Các file

| File | Tác dụng |
|---|---|
| [`ai-settings.model.ts`](ai-settings.model.ts) | Bảng cấu hình AI dùng chung: trạng thái "cầu dao" (circuit breaker) theo từng loại thao tác AI để tạm ngắt khi AI lỗi liên tục. |
| [`api-rate-limit.model.ts`](api-rate-limit.model.ts) | Bảng đếm số request theo khoá + cửa sổ thời gian, dùng cho giới hạn tần suất gọi API. |
| [`audit-log.model.ts`](audit-log.model.ts) | Bảng nhật ký kiểm toán: ai làm hành động gì, lên tài nguyên nào, kết quả ra sao. |
| [`candidate-profile.model.ts`](candidate-profile.model.ts) | Bảng hồ sơ ứng viên bóc tách từ CV (kỹ năng, kinh nghiệm, dự án, chất lượng file), cache theo sourceHash. |
| [`fit-assessment.model.ts`](fit-assessment.model.ts) | Bảng kết quả đánh giá độ phù hợp CV ↔ JD: điểm, chi tiết từng yêu cầu, lỗ hổng, lỗi CV, kế hoạch học, bản nháp CV theo JD. |
| [`fit-policy.model.ts`](fit-policy.model.ts) | Bảng bộ trọng số chấm độ phù hợp (admin sửa được, có phiên bản). |
| [`intake-quota.model.ts`](intake-quota.model.ts) | Bảng hạn mức tải JD/CV mỗi ngày của từng người dùng (giữ chỗ / xác nhận / trả lại). |
| [`interview-blueprint.model.ts`](interview-blueprint.model.ts) | Bảng khung cấu trúc buổi phỏng vấn: số câu theo loại và độ khó cho từng vị trí + cấp độ. |
| [`evaluation-cache.model.ts`](evaluation-cache.model.ts) | Bộ đệm kết quả AI chấm điểm theo mã băm nội dung (SCORE-1): nộp lại đúng bài đó → cùng điểm, 0 token; hạn 30 ngày, xoá cùng tài khoản. |
| [`interview-evaluation-result.model.ts`](interview-evaluation-result.model.ts) | Bảng kết quả chấm điểm cuối buổi phỏng vấn do AI trả về. |
| [`interview-question.model.ts`](interview-question.model.ts) | Bảng câu hỏi của một phiên phỏng vấn (nội dung, giai đoạn, nguồn gốc: ngân hàng / CV / AI). |
| [`interview-quota.model.ts`](interview-quota.model.ts) | Bảng hạn mức số phiên phỏng vấn mỗi ngày của từng người dùng; mỗi lượt RESERVED → COMMITTED, hoặc REFUNDED khi worker sinh câu hỏi thất bại hẳn. |
| [`interview-session.model.ts`](interview-session.model.ts) | Bảng phiên phỏng vấn: trạng thái, phiên bản, cấu hình, trạng thái hội thoại theo lượt, kết quả. |
| [`interview-submission.model.ts`](interview-submission.model.ts) | Bảng bài nộp (các câu trả lời) của một phiên phỏng vấn. |
| [`job-requirement-profile.model.ts`](job-requirement-profile.model.ts) | Bảng hồ sơ yêu cầu công việc bóc tách từ JD (kỹ năng bắt buộc/ưu tiên, số năm, ...), cache theo sourceHash. |
| [`level.model.ts`](level.model.ts) | Bảng cấp độ kinh nghiệm (Fresher, Junior, Middle, Senior, ...). |
| [`operation-record.model.ts`](operation-record.model.ts) | Bảng ghi lại mỗi thao tác chạy nền (sinh câu hỏi, chấm điểm) để chống làm trùng (idempotency) và theo dõi trạng thái. |
| [`outbox-event.model.ts`](outbox-event.model.ts) | Bảng hàng đợi sự kiện (Outbox): ghi cùng transaction rồi được OutboxDispatcher lấy ra xử lý. |
| [`password-reset-otp.model.ts`](password-reset-otp.model.ts) | Bảng mã OTP quên mật khẩu (chỉ lưu dạng băm). |
| [`password-reset-rate-limit.model.ts`](password-reset-rate-limit.model.ts) | Bảng đếm số lần yêu cầu OTP quên mật khẩu để chống spam. |
| [`provider-usage-attempt.model.ts`](provider-usage-attempt.model.ts) | Bảng ghi mỗi lần gọi AI: loại thao tác, model, số token, thời gian, thành công/thất bại (dùng đo chi phí). |
| [`question-bank-item.model.ts`](question-bank-item.model.ts) | Bảng ngân hàng câu hỏi: nội dung song ngữ, loại, độ khó, ý chính cần có, câu hỏi nối tiếp, trạng thái duyệt. |
| [`refresh-token.model.ts`](refresh-token.model.ts) | Bảng refresh token (chỉ lưu bản băm sha256), dùng để xoay vòng và thu hồi phiên đăng nhập. |
| [`retention-run.model.ts`](retention-run.model.ts) | Bảng nhật ký mỗi lần chạy dọn dữ liệu cũ (data retention). |
| [`role.model.ts`](role.model.ts) | Bảng vị trí công việc (Frontend, Backend, Tester, ...). |
| [`skill-node.model.ts`](skill-node.model.ts) | Bảng cây kỹ năng (taxonomy): tên chuẩn, bí danh, quan hệ cha-con, trạng thái duyệt. |
| [`stt-quota.model.ts`](stt-quota.model.ts) | Bảng hạn mức chuyển giọng nói thành chữ mỗi ngày của từng người dùng. |
| [`system-prompt.model.ts`](system-prompt.model.ts) | Bảng system prompt cho AI theo loại và ngôn ngữ, có phiên bản và trạng thái. |
| [`technology.model.ts`](technology.model.ts) | Bảng danh mục công nghệ (React, Node.js, ...). |
| [`user-quota-ledger.model.ts`](user-quota-ledger.model.ts) | Sổ cái hạn mức: ghi từng lần giữ chỗ / trừ / hoàn hạn mức của người dùng. |
| [`user.model.ts`](user.model.ts) | Bảng tài khoản người dùng: email, mật khẩu băm, vai trò, trạng thái khoá, cấp độ. |
