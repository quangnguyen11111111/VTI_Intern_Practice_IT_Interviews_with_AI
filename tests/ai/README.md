# `tests/ai/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test phần gọi AI, bảo vệ dữ liệu gửi AI, system prompt, báo cáo token.

## Các file

| File | Tác dụng |
|---|---|
| [`ai-availability-service.unit.test.ts`](ai-availability-service.unit.test.ts) | Kiểm thử "cầu dao" AI: tạm ngắt khi lỗi liên tục, mở lại sau thời gian chờ. |
| [`ai-data-protection.test.ts`](ai-data-protection.test.ts) | Kiểm thử bảo vệ dữ liệu khi gửi cho AI (che thông tin cá nhân, chặn file độc hại). |
| [`ai-output-logging.unit.test.ts`](ai-output-logging.unit.test.ts) | Kiểm thử nhánh output AI bị từ chối / gọi AI lỗi không in nội dung ra log (cài chuỗi canary, bắt mọi dòng log). |
| [`ai-ownership-retention.integration.test.ts`](ai-ownership-retention.integration.test.ts) | Kiểm thử quyền sở hữu dữ liệu AI và việc dọn dữ liệu cũ. |
| [`ai-provider.contract.test.ts`](ai-provider.contract.test.ts) | Kiểm thử hợp đồng của AI provider (đầu vào/đầu ra đúng định dạng). |
| [`scoring-eval.unit.test.ts`](scoring-eval.unit.test.ts) | Kiểm thử bộ đánh giá chấm điểm C3 (không gọi AI): dữ liệu hợp lệ (câu có thật trong ngân hàng, mỗi buổi đủ 5 loại câu trả lời) và báo cáo tính đúng độ lệch chuẩn, tỉ lệ đúng khoảng, vi phạm thứ hạng. |
| [`system-prompt.integration.test.ts`](system-prompt.integration.test.ts) | Kiểm thử API quản lý system prompt. |
| [`token-baseline-format.unit.test.ts`](token-baseline-format.unit.test.ts) | Kiểm thử định dạng báo cáo token. |
