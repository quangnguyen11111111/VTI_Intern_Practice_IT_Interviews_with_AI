# `src/services/ai/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mọi thứ liên quan tới gọi AI: tạo prompt (có số phiên bản), bảo mật prompt, kiểm tra kết quả AI, thử lại khi lỗi, "cầu dao" tạm ngắt AI, quản lý system prompt.

**Quy ước đặt tên:** File prompt: `ten-prompt.ts` và có hằng số `*_PROMPT_VERSION`; sửa prompt nào thì tăng phiên bản prompt đó.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`providers/`](providers/README.md) | Các "nhà cung cấp" AI cài đặt interface IAiProvider: Gemini (mặc định), Ollama (chạy local, thử nghiệm), Mock (dùng khi test). Chọn bằng biến môi trường AI_PROVIDER. |

## Các file

| File | Tác dụng |
|---|---|
| [`ai-output-log.ts`](ai-output-log.ts) | Ghi log an toàn khi output AI bị từ chối hoặc được sửa lỗi cú pháp nhỏ (F-20.4): chỉ mã lý do, đường dẫn trường lỗi, độ dài; không bao giờ in nội dung. |
| [`AiAvailabilityService.ts`](AiAvailabilityService.ts) | Circuit breaker nhẹ theo operation dựa trên `AiSettings.providerCircuitState`. |
| [`cv-rewrite-prompt.ts`](cv-rewrite-prompt.ts) | Prompt viết lại bullet CV: chỉ đổi câu chữ, số liệu không có thì để [placeholder]. |
| [`evaluation-prompt-v5-draft.ts`](evaluation-prompt-v5-draft.ts) | **Bản nháp, chưa bật** (F-09): prompt chấm điểm SEC03-v5 (ý chính phải được giải thích, liệt kê thuật ngữ tối đa 2 điểm, phát biểu sai mất ý, mức neo cho câu thiếu / sai). Chỉ `scripts/scoring-eval.ts --prompt v5-draft` dùng. |
| [`extraction-prompt.ts`](extraction-prompt.ts) | Prompt + schema bóc tách JD/CV có cấu trúc (`EXTRACTION_PROMPT_VERSION`); taxonomy rỗng vẫn cho phép (đẩy vào unmappedTerms). |
| [`interview-personalize-prompt.ts`](interview-personalize-prompt.ts) | Prompt cá nhân hoá câu hỏi theo JD+CV. |
| [`interview-clarify-prompt.ts`](interview-clarify-prompt.ts) | Prompt trả lời khi ứng viên hỏi lại về câu hỏi (CLARIFY-1): phân loại tin nhắn + lời làm rõ ngắn, không đưa đáp án (`ICLARIFY-v1`). |
| [`interview-closing-prompt.ts`](interview-closing-prompt.ts) | Prompt trả lời câu hỏi ứng viên đặt ở câu kết (CLOSE-1): chỉ dùng thông tin JD, không bịa thông tin công ty, không nhận xét kết quả; `INTERVIEW_CLOSING_PROMPT_VERSION`. |
| [`interview-relevance-prompt.ts`](interview-relevance-prompt.ts) | Prompt hỏi AI câu trả lời có đúng chủ đề câu hỏi không (REDIRECT-1): chỉ trả ON_TOPIC / PARTIAL / OFF_TOPIC, không viết lời nào cho ứng viên; `INTERVIEW_RELEVANCE_PROMPT_VERSION`. |
| [`interview-probe-prompt.ts`](interview-probe-prompt.ts) | Prompt sinh MỘT câu hỏi nối tiếp ngắn (AI probe, tối đa MAX_AI_PROBES/phiên). |
| [`job-security.ts`](job-security.ts) | Chuẩn hoá/validate payload job (operationJobData, interviewJobData, resolveGenerationSetup). |
| [`output-validation.ts`](output-validation.ts) | Schema zod kiểm tra dữ liệu AI trả về (câu hỏi, chấm điểm) có đúng định dạng không trước khi dùng. |
| [`prompt-security.ts`](prompt-security.ts) | Bảo vệ prompt: delimiter, NFKC, redact PII; dựng prompt sinh câu hỏi/chấm điểm; các hàm `generateSafely`, `evaluateSafely`…; hằng `PROMPT_VERSION`. |
| [`provider-errors.ts`](provider-errors.ts) | Phân loại lỗi provider. |
| [`provider-retry.ts`](provider-retry.ts) | Retry gọi provider; không retry 429 do hết hạn mức ngày. |
| [`question-draft-prompt.ts`](question-draft-prompt.ts) | Prompt AI soạn nháp câu hỏi cho ngân hàng. |
| [`question-review-prompt.ts`](question-review-prompt.ts) | Prompt AI kiểm duyệt (SCOPE/CLARITY) câu hỏi nháp. |
| [`SystemPromptService.ts`](SystemPromptService.ts) | Admin system prompt: tạo draft, publish (idempotent), rollback, lấy bản published; bản archived không publish lại. |
