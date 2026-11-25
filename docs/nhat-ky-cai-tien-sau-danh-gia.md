# Nhật ký cải tiến sau báo cáo đánh giá (25/11/2026)

> Nguồn vấn đề: `DANH_GIA_HOI_DONG_2026-11-25.md` (thư mục gốc workspace). Mã vấn đề (C1, H2, H4…) giữ nguyên theo báo cáo.
> Mỗi mục ghi: **vấn đề là gì → đã đổi gì (file:dòng) → luồng mới chạy ra sao → kiểm chứng → câu hội đồng có thể hỏi**.
> Làm từng vấn đề một; chủ dự án đọc và duyệt xong mới sang vấn đề tiếp theo.

## Quyết định đã chốt (25/11/2026)

| Chủ đề | Quyết định |
|---|---|
| Nhịp làm | Từng vấn đề một, có nhật ký, chờ duyệt |
| Phạm vi | Cả 4 phase của báo cáo |
| Git | Mỗi phase một nhánh mới, chưa push. Phase 1: `bugfix/REVIEW-1-sua-loi-cot-loi-cham-diem` |
| Điểm tổng (H2) | Trung bình điểm từng câu, có trọng số theo giai đoạn; 4 chiều kỹ năng chỉ để hiển thị, phải khớp với điểm tổng |
| Chấm lỗi (C1) | Phiên giữ câu trả lời, hiện điểm sơ bộ (0 token) + nút "Chấm lại bằng AI" |
| Ngân hàng câu hỏi (C2) | Claude soạn 45 câu (3 role × 3 cấp × 5 câu), chủ dự án duyệt; câu template cũ chuyển DRAFT |
| Cookie (M7) | Làm ở cuối Phase 3 |
| Bộ đánh giá (C3) | Claude chạy với Gemini free key: gộp 5 câu/lần gọi, khoảng 15 lần gọi, lưu kết quả từng lần để chạy tiếp được |

Trước khi bắt đầu: đã commit phần đang dở trên `feature/DEVMAP-1-so-do-luong-chuc-nang` thành 2 commit (`57d1526` sơ đồ luồng, `696f2ab` quota JD/CV + dọn code + tài liệu).

---

## Phase 1

### H4. Bỏ log nguyên văn output AI ✅

**Vấn đề.** Khi AI trả về sai khuôn, 9 chỗ dùng `console.error(...)` in **nguyên văn** output AI hoặc cả object lỗi. Output chấm điểm chứa nhận xét về câu trả lời của ứng viên; output trích xuất chứa nội dung CV/JD. Điều này trái quy ước "không log nội dung thô". Test canary cũ không phát hiện được vì chỉ kiểm nhánh trích xuất CV.

**Ý tưởng sửa.** Dự án đã có logger an toàn [`src/infrastructure/logging/logger.ts`](../src/infrastructure/logging/logger.ts). Logger này chỉ nhận **mã sự kiện nằm trong danh sách cố định** và một số trường kiểu số / mã viết hoa / hash, nên về cấu trúc không thể in được một object tuỳ ý. Chỉ cần cho mọi chỗ lỗi đi qua logger này.

**Đã đổi:**

| File | Thay đổi |
|---|---|
| [`src/services/ai/ai-output-log.ts`](../src/services/ai/ai-output-log.ts) (**mới**) | `logRejectedOutput(reasonCode, { error?, length? })`: ghi sự kiện `ai.output_rejected` với mã lý do, **đường dẫn** trường lỗi đầu tiên (vd `evaluations.0.score`, chỉ tên trường, không có giá trị) và độ dài output. `firstSchemaPath(error)` lấy đường dẫn từ lỗi zod. |
| [`src/infrastructure/logging/logger.ts`](../src/infrastructure/logging/logger.ts) dòng 14–15 | Thêm mã sự kiện `ai.output_rejected` vào danh sách cho phép (logger bỏ qua mọi sự kiện lạ). |
| [`src/services/ai/output-validation.ts`](../src/services/ai/output-validation.ts) dòng 68, 92 | `parseOrContractError` → `OUTPUT_SCHEMA_INVALID`; lệch tập id câu → `EVALUATION_ID_MISMATCH` (trước đây ném lỗi mà không log). |
| [`src/services/ai/prompt-security.ts`](../src/services/ai/prompt-security.ts) dòng 193, 206, 213, 222, 231 | `parseProviderJson` → `OUTPUT_NOT_TEXT` / `OUTPUT_TOO_LONG` / `OUTPUT_JSON_PARSE_FAILED` (chỉ độ dài); `validateGeneration` → `GENERATION_SCHEMA_INVALID`; `validateEvaluation` → `EVALUATION_SCHEMA_INVALID` / `EVALUATION_QUESTION_SET_INVALID` / `EVALUATION_ID_MISMATCH`. |
| [`src/services/ai/question-draft-prompt.ts`](../src/services/ai/question-draft-prompt.ts) dòng 121 | `QUESTION_DRAFT_SCHEMA_INVALID`. |
| [`src/services/ai/provider-retry.ts`](../src/services/ai/provider-retry.ts) dòng 41 | Thay `console.error(error)` bằng `ai.provider_failed` với số lần thử, mã HTTP, `PROVIDER_TIMEOUT` / `PROVIDER_HTTP_<mã>` / `PROVIDER_ERROR`. |
| [`src/services/interview/InterviewOperationProcessor.ts`](../src/services/interview/InterviewOperationProcessor.ts) dòng 212, 232 | Hai chỗ bắt lỗi trong `process` → `job.failed` với id phiên, số lần thử, mã lỗi đã phân loại (`AI_TIMEOUT`, `AI_OUTPUT_INVALID`…) hoặc `COMMIT_<TÊN_LỖI>` cho lỗi lúc ghi DB (lỗi Mongoose có thể kèm giá trị trường trong message nên chỉ lấy tên loại lỗi). |
| [`tests/ai/ai-output-logging.unit.test.ts`](../tests/ai/ai-output-logging.unit.test.ts) (**mới**) | 6 test: cài chuỗi canary vào output AI giả cho từng validator + `providerRetry`, bắt mọi dòng ghi ra stdout/stderr/console, khẳng định canary không xuất hiện và có đúng dòng `ai.output_rejected` với mã lý do. |
| README `src/services/ai/`, `tests/ai/`, `docs/` | Thêm dòng mô tả file mới. |

**Cố ý không sửa:** 6 chỗ `console.error` ở `middlewares/intake-quota.middleware.ts`, `middlewares/interview-quota.middleware.ts`, `services/ai/SystemPromptService.ts` chỉ in lỗi ghi DB (quota/audit), không chứa nội dung người dùng. Có thể chuyển sang logger sau cho đồng bộ. `utils/PromptTemplate.ts` chỉ in tên biến.

**Log trông thế nào sau khi sửa** (lấy từ lần chạy test):
```json
{"level":"error","event":"ai.output_rejected","reasonCode":"EVALUATION_SCHEMA_INVALID","schemaPath":"dimensions.0.name"}
{"level":"warn","event":"ai.provider_failed","attempt":1,"reasonCode":"PROVIDER_TIMEOUT"}
```
Vẫn đủ để biết *vì sao* AI bị từ chối (trường nào sai), nhưng không biết *nội dung* là gì.

**Kiểm chứng:** `npx tsc --noEmit` sạch. `npx vitest run tests/ai tests/intake/intake-canary-logging.integration.test.ts`: 8 file, 119 test pass. Full suite: 783/785; 2 test fail đều là lỗi đã biết (`google-identity` #3 có sẵn; `quota-rate-limit` fail khi chạy song song, chạy riêng pass 23/23). `npm run project-map:check`: khớp.

**Hội đồng có thể hỏi:**
- *"Không log nội dung thì khi AI trả sai, làm sao debug?"* → Log có mã lý do + đường dẫn trường lỗi (biết trường nào sai khuôn) + độ dài + `requestId`. Khi cần xem nội dung thật thì tái hiện trên môi trường dev bằng dữ liệu giả, không đọc dữ liệu người dùng thật trên production.
- *"Làm sao chắc không còn chỗ nào rò?"* → (1) Logger chỉ nhận mã sự kiện cố định và trường có kiểu/regex chặt; (2) test canary ở cả nhánh thành công (`intake-canary-logging`) lẫn nhánh lỗi (`ai-output-logging`); (3) có thể `grep -rn "console\." src` để rà, hiện các chỗ còn lại đều không chứa nội dung người dùng.
