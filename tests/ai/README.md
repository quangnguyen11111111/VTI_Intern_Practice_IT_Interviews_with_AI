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
| [`gemini-client.unit.test.ts`](gemini-client.unit.test.ts) | Kiểm thử chọn đường gọi Gemini (VERTEX-1, SDK-1): cả hai đường đều dùng `@google/genai`; mặc định AI Studio bằng API key; `GEMINI_BACKEND=vertex` dựng client Vertex đúng project/location/khoá; gửi đúng cấu hình và đóng gói kết quả cùng một kiểu; env thiếu project bị chặn. |
| [`evaluation-prompt-v5-draft.unit.test.ts`](evaluation-prompt-v5-draft.unit.test.ts) | Kiểm thử bản nháp prompt SEC03-v5: production chưa đổi, bản nháp chỉ khác v4 ở tên phiên bản và khối rubric, giữ ranh giới chống chèn lệnh. |
| [`evaluation-single-language.unit.test.ts`](evaluation-single-language.unit.test.ts) | Kiểm thử SEC03-v4.1 (P3-11 + P5-3): prompt chấm điểm gửi ngôn ngữ nhận xét của phiên, nhận nhận xét là chuỗi một ngôn ngữ (chép vào cả en/vi), không còn yêu cầu learningPath và bỏ qua learningPath nếu AI vẫn gửi. |
| [`provider-retry-limits.unit.test.ts`](provider-retry-limits.unit.test.ts) | Kiểm thử giới hạn thời gian gọi AI (T3): 60 giây mỗi lần, tổng 150 giây, khoá worker dài hơn tổng thời gian gọi AI. |
| [`scoring-eval-agreement.unit.test.ts`](scoring-eval-agreement.unit.test.ts) | Kiểm thử hàm đo đồng thuận (F-09): kappa trọng số, ICC(2,1) với ví dụ Shrout & Fleiss, Spearman có hạng bằng nhau, MAE, trung vị. |
| [`scoring-eval.unit.test.ts`](scoring-eval.unit.test.ts) | Kiểm thử bộ đánh giá chấm điểm C3 + F-09 (không gọi AI): dữ liệu hợp lệ (bộ cơ bản, bộ khó), báo cáo tính đúng độ lệch chuẩn / đúng khoảng / thứ hạng / chèn lệnh, phiếu chấm mù không lộ nhãn, đọc CSV điểm người chấm, so AI với người. |
| [`system-prompt.integration.test.ts`](system-prompt.integration.test.ts) | Kiểm thử API quản lý system prompt. |
| [`token-baseline-format.unit.test.ts`](token-baseline-format.unit.test.ts) | Kiểm thử định dạng báo cáo token: tách trung bình theo lần gọi và theo phiên (F-17). |
