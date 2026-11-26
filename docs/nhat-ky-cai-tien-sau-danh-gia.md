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

### H2. Một công thức điểm tổng duy nhất ✅

**Vấn đề.** Có hai công thức điểm tổng cùng chạy. Provider (`validateEvaluation`) tính **trung bình điểm từng câu**, rồi processor (`validateEvaluationResult`) **ghi đè** bằng tổng có trọng số của **4 chiều kỹ năng**. Nhưng 4 điểm chiều cũng do AI tự cho và không gắn với câu nào, nên có thể xảy ra trường hợp 5 câu đều 3/10 mà điểm tổng 7/10. Prompt thì lại nói với AI "backend tính lại từ điểm từng câu". Tài liệu ghi "không tin số AI đưa" là chưa đúng.

**Quyết định (chủ dự án chốt 25/11):** điểm tổng = trung bình điểm từng câu **có trọng số theo giai đoạn**; 4 chiều chỉ để hiển thị (radar) nhưng phải khớp với điểm tổng.

**Công thức** ([`src/domain/interview/scoring.ts`](../src/domain/interview/scoring.ts), file **mới**, nơi duy nhất chứa công thức):

```
điểmTổng = Σ(điểmCâu × trọngSố) / Σ(trọngSố)      (làm tròn 1 chữ số thập phân)

trọngSố:  câu nối tiếp (kind FOLLOW_UP)  0,5      ← đào sâu câu chính, không nên nặng bằng câu chính
          OPENING                         0,5      ← câu làm quen
          CV_DEEP_DIVE                    1
          JD_TECHNICAL                    1,5      ← trọng tâm: đúng yêu cầu kỹ thuật của JD
          SCENARIO                        1,5      ← câu khó nhất buổi
          không có giai đoạn (phiên cũ)   1        → thành trung bình cộng

Kiểm tra 4 chiều:  |0,35×Kỹ thuật + 0,30×Giải quyết VĐ + 0,15×Giao tiếp + 0,20×Thực tế − điểmTổng| ≤ 1,5
```

Ví dụ tính tay (có trong test): điểm 8 (OPENING), 6 (CV), 4 và 6 (JD), 2 (SCENARIO), 5 (nối tiếp)
→ (4 + 6 + 6 + 9 + 3 + 2,5) / 6,5 = 30,5 / 6,5 = **4,7**. Trung bình cộng thường sẽ ra 5,2: câu mở đầu dễ (8 điểm) không còn kéo điểm lên nhiều.

**Đã đổi:**

| File | Thay đổi |
|---|---|
| [`src/domain/interview/scoring.ts`](../src/domain/interview/scoring.ts) (**mới**) | `PHASE_SCORE_WEIGHTS`, `FOLLOW_UP_SCORE_WEIGHT`, `scoreWeightOf`, `computeOverallScore`, `RUBRIC_WEIGHTS` (chuyển từ `output-validation.ts` sang), `dimensionComposite`, `dimensionsConsistent`, `DIMENSION_TOLERANCE = 1,5`. Đặt ở `domain/` vì là quy tắc nghiệp vụ thuần, không phụ thuộc AI/DB. |
| [`src/services/ai/output-validation.ts`](../src/services/ai/output-validation.ts) dòng 72–123 | `validateEvaluationResult(value, questions)` nay nhận `EvaluatedQuestionRef[]` (`id`, `phase`, `kind`, `answered`) thay vì mảng id. Thứ tự kiểm: khuôn zod → đúng tập id → **câu bỏ trống ép 0** (dòng 105) → **điểm tổng = `computeOverallScore`** (dòng 107) → **4 chiều khớp** (dòng 115), lệch thì ném `AiInconsistentOutputError`. |
| [`src/services/ai/provider-errors.ts`](../src/services/ai/provider-errors.ts) dòng 14, 29 | Lỗi mới `AiInconsistentOutputError`: output đúng khuôn nhưng tự mâu thuẫn. Phân loại là **được thử lại** (`retryable: true`, mã `AI_OUTPUT_INVALID`), vì AI không tất định, gọi lại thường cho kết quả nhất quán. Khác `AiProviderContractError` (sai khuôn, không thử lại). |
| [`src/services/interview/InterviewOperationProcessor.ts`](../src/services/interview/InterviewOperationProcessor.ts) dòng 206–215 | Truyền `phase`, `kind`, `answered` của từng câu vào `validateEvaluationResult`. |
| [`src/services/ai/prompt-security.ts`](../src/services/ai/prompt-security.ts) dòng 11, 45, 245 | `validateEvaluation` (provider + luồng cũ) gọi cùng `computeOverallScore`. Prompt chấm điểm nói rõ công thức + ràng buộc 4 chiều. `PROMPT_VERSION` `SEC03-v3` → **`SEC03-v4`**. |
| Test | Mới: [`tests/interview/interview-scoring.unit.test.ts`](../tests/interview/interview-scoring.unit.test.ts) (8 test: trọng số, ví dụ tính tay, phiên cũ, câu bỏ trống, 4 chiều mâu thuẫn → được thử lại). Sửa: `ai-provider.contract` (chữ ký mới, kỳ vọng 7,2), `ai-data-protection` (6 → 5,6, vì không còn làm tròn số nguyên), `ai-output-logging` (chữ ký mới), `helpers/ScriptedAiProvider.ts` (điểm câu giả 8,7,6 lặp lại thay vì 8,7,6,5,4,3… giảm dần, để khớp 4 chiều; dữ liệu cũ chính là kiểu mâu thuẫn mà H2 chặn). |
| Tài liệu | `docs/huong-dan-doc-code-theo-luong.md` mục 3.10; sơ đồ project-map (`flows/interview/evaluation-result.ts` thêm ô "Công thức điểm tổng", `SEC03-v4`); README `domain/interview/`, `tests/interview/`; `CLAUDE.md`. |

**Luồng chấm sau khi sửa** (phần in đậm là mới):
```
Job SUBMIT_ANSWERS → InterviewOperationProcessor.process
  → evaluateThroughBoundary → GeminiAiProvider.evaluateAnswers
      → validateEvaluation (kiểm khuôn; điểm tổng tạm = computeOverallScore)
  → validateEvaluationResult(data, [{id, phase, kind, answered}])      ← quyết định cuối, lưu DB
      → khuôn zod → đúng tập id → **câu bỏ trống = 0**
      → **overallScore = computeOverallScore(...)**  (domain/interview/scoring.ts)
      → **4 chiều lệch > 1,5 → AiInconsistentOutputError → handleProviderFailure: thử lại (tối đa 3 lần)**
  → commitEvaluation
```

**Lưu ý cho C1:** khi đã hết 3 lần thử, phiên vẫn chuyển FAILED như cũ. C1 sẽ xử lý đường này.

**Kiểm chứng:** `npx tsc --noEmit` sạch. Full suite: 792/793 pass, chỉ còn `google-identity` #3 (lỗi có sẵn). `project-map:generate` + test sơ đồ pass.

**Hội đồng có thể hỏi:**
- *"Vì sao JD_TECHNICAL và SCENARIO nặng gấp 3 lần OPENING?"* → Mục tiêu sản phẩm là luyện cho đúng JD. Câu mở đầu chủ yếu để làm quen và lấy ngữ cảnh, câu kỹ thuật/tình huống mới đo năng lực theo yêu cầu tuyển dụng. Trọng số là tham số nghiệp vụ, đặt ở một chỗ (`PHASE_SCORE_WEIGHTS`), dễ chỉnh khi có dữ liệu hiệu chỉnh (C3).
- *"Câu nối tiếp tính thế nào?"* → Trọng số 0,5. Câu nối tiếp đào sâu câu chính nên vừa được tính riêng, vừa được AI xem xét khi chấm câu chính (prompt có hướng dẫn), nên không cho nặng bằng câu chính để tránh tính hai lần.
- *"Nếu AI vẫn cho điểm 4 chiều sai sau 3 lần?"* → Hiện phiên FAILED (giống lỗi AI khác). Sau C1 sẽ có điểm sơ bộ + nút chấm lại.
- *"Điểm từng câu vẫn do AI cho, vậy có khác gì?"* → Đúng, điểm từng câu vẫn là đánh giá của AI. Cái khác là điểm tổng giờ **truy vết được**: bằng một công thức công khai từ các điểm câu người dùng nhìn thấy, và 4 chiều không thể mâu thuẫn với nó. Độ tin cậy của chính điểm từng câu sẽ được đo ở C3.

### C1. Chấm điểm lỗi không còn làm mất buổi phỏng vấn ✅

**Vấn đề.** AI chấm lỗi hết 3 lượt thử thì phiên chuyển `FAILED` vĩnh viễn: không có cách chấm lại, lịch sử khoá nút ("Không khả dụng"), người dùng không xem lại được câu trả lời của chính mình. Gemini quá tải một lúc là mất trắng 15–25 phút luyện tập.

**Quyết định (chủ dự án chốt 25/11):** giữ câu trả lời, hiện điểm sơ bộ 0 token + nút "Chấm lại bằng AI".

**Thiết kế trạng thái (Claude đề xuất, ghi lại để giải thích được):** giữ `status: 'FAILED'` và dùng trường **`failedStage`** có sẵn để phân biệt:

| Trạng thái | Ý nghĩa | Làm gì được |
|---|---|---|
| FAILED + `failedStage: 'GENERATION'` | Lỗi lúc sinh câu hỏi, chưa có câu trả lời nào | Kết thúc; tạo phiên mới |
| FAILED + `failedStage: 'EVALUATION'` | Lỗi lúc chấm, **bản nộp còn nguyên** | Xem câu trả lời + điểm sơ bộ; chấm lại FAILED → EVALUATING |

Không thêm trạng thái mới `EVALUATION_FAILED` vì danh sách trạng thái đang bị liệt kê ở khoảng 12 nơi (model, validator, State pattern cũ, retention, analytics, client). Thêm một giá trị là phải sửa tất cả mà hành vi không khác gì. Analytics chỉ tính phiên COMPLETED nên không bị ảnh hưởng.

**Luồng mới:**
```
Lượt cuối / nộp bài → Outbox → InterviewOperationProcessor.process('SUBMIT_ANSWERS')
  AI lỗi tạm thời → thử lại (≤ 3 lần, lùi dần)
  hết lượt / lỗi vĩnh viễn → handleProviderFailure
      → computeProvisionalEvaluation → provisional-evaluation.ts buildProvisionalEvaluation   (0 token)
            mỗi câu: AnswerAssessor.assessAnswer → điểm = độPhủ × 10 (bỏ trống = 0)
            điểm tổng: computeOverallScore (cùng trọng số với điểm chính thức, H2)
      → transaction: phiên FAILED + failedStage EVALUATION + provisionalEvaluation; trả quota; bản nộp FAILED
Client: useInterviewSession thấy FAILED + EVALUATION → chuyển /interview/:id/result
  InterviewResultPage → EvaluationFailedView (câu trả lời + điểm sơ bộ + nút)
  bấm nút → interviewApi.retryEvaluation → POST /interviews/:id/evaluation/retry
      → InterviewWorkflowService.retryEvaluation (transaction):
            kiểm FAILED + EVALUATION, đúng expectedVersion, ≤ 3 lần / 24 giờ
            → sao chép bản nộp FAILED gần nhất → enqueueEvaluation (Outbox, bản nộp mới submissionVersion + 1)
            → CAS FAILED → EVALUATING (bỏ mốc xoá dữ liệu của phiên FAILED)
      → 202; trang hiện "AI đang chấm…", hỏi lại server mỗi 3 giây
  Worker chấm lại bằng đúng process ở trên → COMPLETED (xoá provisionalEvaluation) hoặc lại FAILED (hiện lại nút)
```

**Đã đổi (backend):**

| File | Thay đổi |
|---|---|
| [`src/services/interview/provisional-evaluation.ts`](../src/services/interview/provisional-evaluation.ts) (**mới**) | `buildProvisionalEvaluation(questions, answers)`: điểm sơ bộ từng câu + điểm tổng. Hàm thuần, dễ test. |
| [`src/domain/interview/types.ts`](../src/domain/interview/types.ts) | Kiểu `ProvisionalEvaluation` / `ProvisionalEvaluationItem` (`score`, `quality`, `missingKeyPoints` = **số lượng** ý chưa nhắc, không lộ nội dung ý chính vì đó là đáp án). |
| [`src/domain/interview/constants.ts`](../src/domain/interview/constants.ts) | `MAX_EVALUATION_RETRIES_PER_DAY = 3`. |
| [`src/models/interview-session.model.ts`](../src/models/interview-session.model.ts) | Trường `provisionalEvaluation` (mặc định null). |
| [`src/services/interview/InterviewOperationProcessor.ts`](../src/services/interview/InterviewOperationProcessor.ts) | `computeProvisionalEvaluation` (đọc bản nộp + câu cần chấm, cùng bộ lọc với nhánh chấm; lỗi ở đây bị nuốt để không chặn đường chuyển FAILED). `handleProviderFailure` lưu kèm điểm sơ bộ. `commitEvaluation` đặt `provisionalEvaluation: null`. |
| [`src/services/interview/InterviewWorkflowService.ts`](../src/services/interview/InterviewWorkflowService.ts) | `retryEvaluation(id, actorId, idempotencyKey, expectedVersion)` + hằng `RETRY_EVALUATION_ROUTE`. Cùng khuôn với `submitAnswers`: replay theo khoá → transaction → `enqueueEvaluation` → CAS. |
| [`src/validators/interview.validator.ts`](../src/validators/interview.validator.ts) | `interviewRetryEvaluationSchema`: bắt buộc Idempotency-Key, body chỉ có `expectedVersion`. |
| [`src/controllers/interview.controller.ts`](../src/controllers/interview.controller.ts) | `retryEvaluation` → 202. |
| [`src/routes/interview.route.ts`](../src/routes/interview.route.ts) | `POST /:id/evaluation/retry`: authenticate → authorize → requireInterviewOwner → validate → `aiRateLimit`. **Không** gắn `interviewQuotaMiddleware`: chấm lại không phải một buổi mới. |
| [`src/repositories/interview.repository.ts`](../src/repositories/interview.repository.ts) + 2 interface | API trả thêm `failedStage`, `provisionalEvaluation` (xem phiên) và `failedStage` (lịch sử). |

**Đã đổi (client):**

| File | Thay đổi |
|---|---|
| [`client/src/features/InterviewResult/components/EvaluationFailedView.tsx`](../client/src/features/InterviewResult/components/EvaluationFailedView.tsx) (**mới**) | Thông báo câu trả lời còn nguyên, điểm sơ bộ (ghi rõ "chưa phải điểm chính thức"), từng câu: câu trả lời, nhãn mức phủ, "Chưa nhắc N ý chính"; nút chấm lại + lỗi. Bỏ câu kết (không chấm). |
| [`client/src/pages/InterviewResultPage.tsx`](../client/src/pages/InterviewResultPage.tsx) | Hiện được 3 trạng thái: COMPLETED, FAILED do chấm điểm, EVALUATING (màn chờ + hỏi lại mỗi 3 giây). Trước đây mọi trạng thái khác COMPLETED đều bị đẩy về phòng phỏng vấn. |
| [`client/src/services/api/interviewApi.ts`](../client/src/services/api/interviewApi.ts) | `retryEvaluation(sessionId, expectedVersion)`; Idempotency-Key gắn với `retry-evaluation:<version>`: bấm lại khi mất mạng dùng lại khoá cũ, lần chấm lại sau một lần lỗi mới (version đã tăng) dùng khoá mới. |
| [`client/src/features/InterviewRoom/hooks/useInterviewSession.ts`](../client/src/features/InterviewRoom/hooks/useInterviewSession.ts) | FAILED + EVALUATION → chuyển sang trang kết quả thay vì báo lỗi. |
| [`client/src/features/InterviewHistory/`](../client/src/features/InterviewHistory/) `types.ts`, `HistoryTable.tsx`, `pages/InterviewHistoryPage.tsx` | `isRetryableFailure`; phiên chấm lỗi hiện "Chưa chấm được" + nút "Xem & chấm lại" mở trang kết quả. |
| `features/InterviewRoom/types.ts` | Kiểu `failedStage`, `provisionalEvaluation`. |

**Test mới:** `tests/interview/evaluation-retry.integration.test.ts` (4 test: cả vòng lỗi → điểm sơ bộ → chấm lại → COMPLETED; idempotency; 409/409/403; giới hạn 3 lần → 429), `tests/interview/provisional-evaluation.unit.test.ts` (2), client `EvaluationFailedView.test.tsx` (2), thêm 1 test vào `InterviewHistoryPage.test.tsx`.

**Tài liệu:** `docs/openapi.yaml` (endpoint mới + mô tả `provisionalEvaluation`), `docs/architecture/data_model.md`, `docs/huong-dan-doc-code-theo-luong.md` mục 3.10 (đoạn "Khi AI chấm lỗi"), sơ đồ project-map (ô "Màn AI chưa chấm được + chấm lại" với chuỗi client → route → validator → controller → service), README 3 thư mục.

**Hai điều phát hiện khi làm:**
1. **Tài liệu ghi sai mã lỗi ownership.** Mục 3.2 hướng dẫn đọc code ghi `requireOwnership` "không phải của mình thì 404". Code thật: **không tồn tại → 404, của người khác → 403 `AUTH_FORBIDDEN`**. Đã sửa tài liệu theo code, test mới xác nhận.
2. **Quy tắc H2 + câu bỏ trống.** Test đầu tiên kẹt ở EVALUATING vì câu bỏ trống bị ép 0 làm điểm tổng tụt (5,8) trong khi 4 chiều giả vẫn ~7,45, lệch quá 1,5 nên lệnh bị đưa lại hàng chờ. Hệ thống làm đúng thiết kế. Với AI thật, prompt đã dặn "câu trống = 0" nên 4 chiều cũng phải thấp theo. Nếu khi chạy thật (C3) thấy quy tắc này hay từ chối, cần xem lại ngưỡng 1,5.

**Lưu ý đã biết (chưa sửa):** output Gemini sai khuôn bị ném dưới dạng `AppError` 502, và bộ phân loại lỗi coi 502 là lỗi tạm thời. Vì vậy output sai khuôn từ Gemini thực tế **vẫn được thử lại** 3 lần (tốn token nhưng tăng khả năng thành công). Không đổi trong C1; có số liệu ở C3 thì quyết định có giữ không.

**Kiểm chứng:** backend `tsc` sạch, full suite **798/799** (chỉ còn `google-identity` #3 có sẵn); client `tsc -b` + `eslint .` sạch, **165/165**; `project-map:check` khớp (597 ô).

**Chưa kiểm chứng:** chưa bấm thử trên trình duyệt thật. Cách thử tay: tạm đặt `GEMINI_API_KEY` sai → làm hết một phiên → chờ phiên FAILED → mở trang kết quả, kiểm tra điểm sơ bộ → trả key đúng → bấm "Chấm lại bằng AI".

**Hội đồng có thể hỏi:**
- *"Điểm sơ bộ có đáng tin không?"* → Không, và giao diện nói rõ điều đó. Đây là độ phủ ý chính tính bằng so khớp từ khoá (0 token), dùng để người dùng có phản hồi tức thì thay vì màn hình trống. Nó không vào lịch sử điểm hay analytics, và bị xoá khi AI chấm được. (Nhược điểm của bộ so khớp này là H1, sẽ sửa ở Phase 2.)
- *"Bấm chấm lại 2 lần liền có tạo 2 lệnh không?"* → Không. (1) Cùng Idempotency-Key thì trả lại biên nhận cũ. (2) Khác khoá thì lần thứ hai bị CAS theo `version` chặn (409), vì lần đầu đã chuyển phiên sang EVALUATING và tăng version.
- *"Sao chấm lại không trừ quota?"* → Quota ngày giới hạn số **buổi** phỏng vấn. Chấm lại là hoàn thành một buổi đã được tính quota, lỗi lại nằm ở phía hệ thống. Chi phí được giới hạn bằng `aiRateLimit` + tối đa 3 lần / 24 giờ / phiên.
- *"Vì sao không tự động chấm lại sau vài phút mà bắt người dùng bấm?"* → Lỗi thường gặp là hết quota ngày của Gemini, tự thử lại liên tục chỉ đốt request. Để người dùng chủ động thì dễ kiểm soát chi phí, và người dùng vẫn xem được câu trả lời ngay. Có thể thêm job tự thử lại sau, khi có số liệu.

### M1. Gỡ luồng cũ (InterviewService cũ + State pattern) ✅

**Vấn đề.** Controller có hai luồng song song cho `/generate`, `/submit`, `/progress`: luồng Outbox (hiện hành) và luồng cũ (`InterviewService` + `InterviewContext` + 6 class trạng thái, `@deprecated` theo ADR 003). Code không ai gọi vẫn nằm đó, dễ bị hỏi "cái này chạy ở đâu?".

**Phát hiện quan trọng khi khảo sát (đính chính).** Báo cáo đánh giá và hướng dẫn đọc code (do Claude viết 25/11) ghi "tự lưu nháp `/progress` không gửi `Idempotency-Key` nên vẫn đi luồng cũ". **Điều đó sai.** Controller rẽ nhánh `/progress` theo **`expectedVersion` trong body** chứ không theo khoá, và client (`useAutosave` → `saveInterviewProgress`) luôn gửi `expectedVersion`. Vì vậy luồng cũ là **code chết hoàn toàn** và M1 không cần sửa client. ADR 003 vốn ghi đúng điều kiện này.

**Cách xác định chính xác phần bị ảnh hưởng (thí nghiệm, đã hoàn tác).** Tạm cho 3 nhánh cũ trong controller + 2 nhánh cũ trong job handler ném lỗi, chạy full suite, ghi lại test fail, rồi `git checkout` trả lại. Kết quả: 8 test trong 3 file phụ thuộc luồng cũ (`ai-ownership-retention` 3, `system-prompt` 3, `quota-rate-limit` 2), cộng test riêng của State pattern.

**Quyết định (chủ dự án chốt 25/11):** (1) xoá State pattern, ghi ADR thay thế; (2) ghi phiên bản prompt **thật trong code** vào phiên thay cho phiên bản system prompt admin.

**Đã xoá (−2.756 dòng, +329):**

| Phần | Chi tiết |
|---|---|
| State pattern | `domain/interview/InterviewContext.ts`, `IInterviewState.ts`, `states/` (6 class + README), `exceptions/InvalidStateTransitionException.ts` (+ README) |
| Service cũ | `InterviewService.generateQuestions / submitAnswers / saveProgress / recordPublishedPromptVersion`; constructor còn 4 phụ thuộc (repo phiên, lịch sử, thống kê, Fit) thay vì 9 |
| Controller | 3 nhánh rẽ "không khoá / không version → luồng cũ" |
| Job handler | Nhánh payload `{ interviewId, ownerId }` của `GenerateQuestionJobHandler`, `EvaluateAnswersJobHandler` (mỗi file còn ~20 dòng); `interviewJobData` trong `job-security.ts` |
| Repository | 7 hàm ghi chỉ luồng cũ dùng: `updateStatus`, `update`, `updateTokenUsage`, `updatePromptVersion`, `createQuestions`, `updateQuestionAnswer`, `updateQuestionFeedback` (+ `assertSession`) |
| Khác | `terminalUpdate` (retention-policy), kiểu `GeneratePayload` / `SubmitPayload` / `SaveProgressPayload` |
| Test | `interview-state-machine.integration.test.ts` (10 test chỉ kiểm State pattern); `system-prompt` test 10–12 |

**Đã đổi / thêm:**

| File | Thay đổi |
|---|---|
| [`src/domain/interview/types.ts`](../src/domain/interview/types.ts) | `InterviewStatus` chuyển về đây, kèm **bảng bước chuyển → hàm thực hiện** (đọc bảng này để trả lời "máy trạng thái nằm ở đâu"). |
| [`src/validators/interview.validator.ts`](../src/validators/interview.validator.ts) | `/generate`, `/submit` **bắt buộc** `Idempotency-Key`; `/progress`, `/submit` **bắt buộc** `expectedVersion` (bỏ phương án body kiểu cũ `{ answers }`). Thiếu → 400. |
| [`src/services/interview/InterviewOperationProcessor.ts`](../src/services/interview/InterviewOperationProcessor.ts) | Ghi `aiPromptVersions.evaluation = PROMPT_VERSION` khi lưu kết quả chấm; `aiPromptVersions.generation` khi sinh câu **có gọi AI** (phiên JD+CV → `INTERVIEW_PERSONALIZE_PROMPT_VERSION`, phiên thủ công → `PROMPT_VERSION`), lấy hết từ ngân hàng → `null`. |
| [`src/models/interview-session.model.ts`](../src/models/interview-session.model.ts) + repository/interface | Trường `aiPromptVersions { generation, evaluation }`; trường cũ `promptVersions` giữ cho phiên cũ, không ghi mới. |
| [`client/src/pages/AdminSystemPromptsPage.tsx`](../client/src/pages/AdminSystemPromptsPage.tsx) | Khung ghi chú "Để tham khảo, chưa được dùng khi gọi AI". |
| Test viết lại theo Outbox | `ai-ownership-retention`: cùng tính chất bảo mật nhưng chạy qua `InterviewWorkflowService` + `InterviewOperationProcessor` (chặn câu hỏi của phiên khác khi nộp; hàng đợi chỉ chứa id, không có nội dung trả lời; mốc xoá 30/365 ngày; chặn id câu ngoài phiên trong kết quả AI). `quota-rate-limit`: gửi `Idempotency-Key`, kỳ vọng 202 + GENERATING. `fit-gate`, `interview-generation-blockers`, `request-validation`: theo chữ ký mới. Thêm kiểm `aiPromptVersions` vào `evaluation-retry` và `interview-concurrency`. |
| Tài liệu | ADR 002 → **Superseded** (thêm mục 4: vì sao thay, bảng bước chuyển); ADR 003 thêm mục cập nhật; `architecture.md` mục 3 (sơ đồ thêm FAILED → EVALUATING); hướng dẫn đọc code mục 3.14 + 5 (đính chính); OpenAPI (header bắt buộc); data model; sơ đồ project-map (thay nhánh "State pattern" bằng ô "Vòng đời phiên (CAS theo version)", sửa mô tả 4 flow); README 6 thư mục; `CLAUDE.md`; báo cáo đánh giá (đính chính M1). |

**Ba điều phát hiện khi gỡ (quan trọng để biết):**
1. **Lỗi thật bị test cũ che: quota phỏng vấn ngày không được trả khi worker sinh câu hỏi thất bại.** `InterviewQuotaMiddleware` chốt quota khi response 2xx. Luồng Outbox trả 202 *trước khi* gọi AI, nên khi worker lỗi chỉ `UserQuotaLedger` được trả, còn `InterviewQuota` (giới hạn số buổi/ngày) vẫn bị trừ. Test "releases quota when generation fails" chỉ đúng với luồng cũ đồng bộ. **Chưa sửa** (ngoài phạm vi M1); đã thay test bằng `it.todo` có giải thích, chờ chủ dự án quyết định.
2. **Trang admin System Prompts không có tác dụng thật.** Tác dụng duy nhất của nó trước đây (luồng cũ ghi số phiên bản vào phiên) chỉ là ghi nhận, không phải prompt thật được dùng. Đã ghi rõ trên giao diện và trong tài liệu.
3. **Sơ đồ ghi sai tên hàm:** ô "AI sinh câu (dự phòng)" ghi `generateSafely`, nhưng `QuestionSelectionService` thật gọi `generateThroughBoundary`. Contract test không bắt được vì `generateSafely` vẫn tồn tại (script Ollama dùng). Đã sửa.

**Giữ lại có chủ đích:** `generateSafely` / `evaluateSafely` (script `ollama-benchmark` và test bảo mật `ai-data-protection` dùng), `mapLegacyDifficulty` (`QuestionSelectionService` dùng cho câu AI sinh), `SystemPromptService` + trang admin (CRUD vẫn chạy, chỉ là chưa được dùng khi gọi AI).

**Kiểm chứng:** `npx tsc --noEmit` sạch (src). Backend full suite **785 pass + 1 todo / 787**, chỉ còn `google-identity` #3 (có sẵn). Client `tsc -b`, `eslint`, **165/165**. `project-map:generate` khớp (589 ô, 348 file).

**Lưu ý kỹ thuật:** `npx tsc -p tests/tsconfig.json` có lỗi kiểu **có sẵn từ trước** ở một số test (`FakeScheduler` thiếu `scheduleRecurring`, kiểu của `model.init()`, `auth.integration`…). Vitest không kiểm kiểu nên các lỗi này không làm test fail. Test mới của C1 cũng dính cùng loại vì chép mẫu dựng DB. Nên dọn thành một việc riêng.

**Hội đồng có thể hỏi:**
- *"Đồ án ghi dùng State pattern, sao giờ không còn?"* → State pattern ban đầu giải quyết "trạng thái nào được làm gì", nhưng nó chạy trong bộ nhớ nên không chống được hai request đồng thời. Khi chuyển sang Outbox (ADR 003), mỗi bước chuyển là một câu cập nhật có điều kiện `{ status, version }` trong transaction: vừa kiểm "được phép không", vừa chống ghi đè đồng thời. Giữ cả hai là trùng lặp và gây nhầm, nên đã gỡ, có ADR ghi lại. Bảng bước chuyển nằm ở `InterviewStatus` (`types.ts`).
- *"Xoá code thế này làm sao chắc không hỏng gì?"* → (1) Thí nghiệm tắt luồng cũ rồi chạy toàn bộ test để biết chính xác test nào phụ thuộc; (2) mỗi tính chất bảo mật mà test cũ kiểm đều được kiểm lại trên luồng Outbox; (3) `tsc` + full suite + contract test sơ đồ đều pass.
- *"`aiPromptVersions` để làm gì?"* → Truy vết: mỗi điểm số biết được chấm bằng phiên bản prompt nào (`SEC03-v4`). Khi đổi prompt và tăng phiên bản, có thể so điểm trước/sau theo phiên bản.

### Q1. Hoàn lượt quota phỏng vấn ngày khi worker sinh câu hỏi thất bại ✅

**Vấn đề (phát hiện khi làm M1).** `InterviewQuotaMiddleware` giữ một lượt (RESERVED) trước khi vào controller và **chốt** lượt (COMMITTED) khi response 2xx. Luồng Outbox trả **202 trước khi gọi AI**, nên lượt đã chốt rồi worker mới chạy. Worker sinh câu thất bại hẳn thì chỉ trả lại sổ `UserQuotaLedger`, còn `InterviewQuota` (giới hạn số buổi/ngày, mặc định 5) **vẫn bị trừ**: người dùng mất một buổi vì lỗi của hệ thống. Test cũ không bắt được vì chạy qua luồng đồng bộ đã gỡ.

**Cách sửa:**
- Thêm trạng thái lượt **`REFUNDED`** ([`src/models/interview-quota.model.ts`](../src/models/interview-quota.model.ts)). Giữ dòng ghi thay vì xoá, để có dấu vết và để `reserve` vẫn thấy khoá đã tồn tại (không trừ thêm nếu ai đó gọi lại `/generate`).
- Khoá lượt đưa về **một hàm dùng chung** `interviewGenerateQuotaKey(id)` ([`src/services/quota/InterviewQuotaService.ts`](../src/services/quota/InterviewQuotaService.ts)); middleware và processor cùng gọi, nên không thể lệch nhau.
- [`InterviewOperationProcessor.handleProviderFailure`](../src/services/interview/InterviewOperationProcessor.ts): với `GENERATE_QUESTIONS`, **trong cùng transaction** chuyển FAILED, chạy một câu cập nhật có điều kiện:
  ```
  updateOne({ userId, used > 0, reservations có key đó ở trạng thái RESERVED|COMMITTED },
            { used − 1, lượt → REFUNDED })
  ```
  Nhận cả RESERVED (worker lỗi trước khi response kịp chốt). Chạy lại lệnh (redelivery) thì không còn lượt nào khớp nên không hoàn hai lần. Lưu ý `actorId` của OperationRecord là ObjectId, còn `userId` của quota là chuỗi, nên phải `.toString()`, nếu không điều kiện sẽ không bao giờ khớp.
- Chấm điểm lỗi **không** hoàn lượt: đã có chấm lại miễn phí (C1), buổi phỏng vấn vẫn được dùng.

**Test** (`tests/security/quota-rate-limit.integration.test.ts`, thay `it.todo`): (1) `/generate` → 202, lượt COMMITTED → worker lỗi → phiên FAILED/GENERATION, `used = 0`, lượt REFUNDED; chạy lại lệnh không hoàn lần hai; gọi lại `/generate` trả 409 và không trừ thêm. (2) Lượt còn RESERVED lúc worker lỗi vẫn được hoàn.

**Kiểm chứng:** `tsc` sạch; full suite 787/788 (chỉ `google-identity` #3 có sẵn); sơ đồ cập nhật mô tả bước lỗi của luồng sinh câu hỏi.

**Hội đồng có thể hỏi:** *"Hai hệ thống quota (`InterviewQuota` và `UserQuotaLedger`) khác nhau thế nào?"* → `InterviewQuota` giới hạn **số buổi/ngày** cho người dùng (middleware, theo ngày và múi giờ). `UserQuotaLedger` là **sổ kế toán theo từng thao tác AI** (RESERVED → SETTLED/RELEASED, kèm token) để thống kê chi phí. Lỗi phía hệ thống phải trả lại cả hai.

## Phase 2 (nhánh `feature/REVIEW-2-chat-luong-ai`)

### C2. Ngân hàng câu hỏi biên soạn thay câu sinh bằng template ✅ (⏳ chờ chủ dự án duyệt nội dung)

**Vấn đề.** 150 câu cũ ở `question-bank.seed.ts` sinh bằng ghép chuỗi (3 role × 3 level × 5 stack × vài khuôn câu): câu na ná nhau, chỉ đổi tên công nghệ; ý chính là nhãn chung chung ("Explains the core concept"…) nên `AnswerAssessor` và prompt chấm điểm không có rubric chuyên môn thật. Seed còn gắn `status: PUBLISHED` + `reviewedAt: new Date()` dù chưa ai duyệt.

**Cách sửa:**

| File | Thay đổi |
|---|---|
| [`src/seeds/question-bank-curated.data.ts`](../src/seeds/question-bank-curated.data.ts) (mới) | **45 câu** (mã `QC-{FE\|BE\|QA}-{FRESHER\|JUNIOR\|SENIOR}-0N`, 5 câu mỗi nhóm) + 7 câu mở đầu. Mỗi câu: 3 ý chính có trọng số (tổng = 1), mỗi ý ≥ 3 alias là **thuật ngữ người trả lời phải tự nói ra**; 2 câu nối tiếp; đáp án mẫu en/vi; mã công nghệ + kỹ năng có trong taxonomy. |
| [`src/seeds/question-bank-curated.seed.ts`](../src/seeds/question-bank-curated.seed.ts) (mới) | Ghi vào `QuestionBankItem` với `PUBLISHED`, `source: CURATED`, `reviewedAt: null` (chưa duyệt thật). Upsert theo `code`: chạy lại không trùng; sửa nội dung thì `version + 1` (phiên cũ giữ bản sao câu đã hỏi nên không bị ảnh hưởng). Câu mở đầu đổi mã thành `QC-DISCOVERY-NN`, ý chính cụ thể (tình huống cụ thể / vai trò bản thân / bài học). |
| [`src/seeds/question-bank.seed.ts`](../src/seeds/question-bank.seed.ts) | 150 câu template chuyển **DRAFT**, `reviewedAt: null` (selection chỉ lấy PUBLISHED nên không còn được hỏi; giữ để admin tham khảo). Bỏ câu mở đầu (đã chuyển sang file mới). |
| [`src/seeds/index.ts`](../src/seeds/index.ts) | Gọi `seedCuratedQuestionBank()` sau `seedQuestionBank()`. |
| [`src/scripts/apply-curated-question-bank.ts`](../src/scripts/apply-curated-question-bank.ts) (mới) + `npm run db:apply-curated-bank` | Áp vào **DB đang có mà không xoá dữ liệu**: mặc định chỉ in số câu sẽ đổi; `npm run db:apply-curated-bank -- --apply` mới ghi (template `Q-...` PUBLISHED → DRAFT, upsert câu `QC-...`). |
| [`tests/question-bank/question-bank-curated.unit.test.ts`](../tests/question-bank/question-bank-curated.unit.test.ts) (mới) | 5 test kiểm **chất lượng dữ liệu** (xem dưới). |

**Test kiểm chất lượng dữ liệu (chạy 0 token, mỗi lần sửa câu đều phải pass):**
1. Đúng 45 câu, mã không trùng, 9 nhóm × 5 câu.
2. Mã công nghệ / kỹ năng có thật trong `technology.seed.ts`, `skill-node.seed.ts`.
3. ≥ 3 ý chính, tổng trọng số = 1, mỗi ý ≥ 3 alias; alias sau `normalize()` còn ≥ 3 ký tự (`normalize` xoá số đứng riêng như "409", "5 whys" → "whys", và `AnswerAssessor` bỏ alias < 3 ký tự, nên alias kiểu đó không bao giờ khớp: đã thay các alias như vậy, vd "409" → "409 conflict", "5 whys" → "five whys"); 2 câu nối tiếp; đáp án mẫu > 150 ký tự.
4. **Alias không trùng cụm từ có trong câu hỏi**: nếu không, ứng viên chỉ cần nhắc lại câu hỏi là "trúng" ý chính (đúng lỗi H1 của bộ cũ).
5. **Đáp án mẫu (cả vi và en) trúng ≥ 2/3 ý chính của chính nó** qua `AnswerAssessor` thật: kiểm alias đủ rộng để câu trả lời đúng được nhận ra.

**⏳ Việc chủ dự án cần làm:** đọc 45 câu trong `question-bank-curated.data.ts` (mỗi câu ~20 dòng), sửa câu / ý chính / alias nếu thấy chưa đúng trình độ; chạy lại `npx vitest run tests/question-bank` sau khi sửa. Duyệt xong có thể đặt `reviewedAt` (hiện để `null` cho trung thực). Áp vào DB dev: `npm run db:apply-curated-bank` (xem trước) rồi `-- --apply`.

**Danh sách câu (để duyệt nhanh):**
- FE Fresher: props vs state; useEffect + dependency array; key khi render list; controlled/uncontrolled input; let/const/var.
- FE Junior: re-render quá nhiều; lift state / Context / Redux-Zustand; gọi API + loading/lỗi/response lệch thứ tự; event loop (setTimeout vs Promise); responsive + accessibility.
- FE Senior: cấu trúc frontend nhiều team; LCP 5s trên mobile; CSR/SSR/SSG; XSS + nơi lưu token; nâng major version thư viện lõi.
- BE Fresher: HTTP method; status code; Node event loop; khoá chính/ngoại/index; SQL injection.
- BE Junior: lost update (optimistic/pessimistic lock); ACID; truy vấn chậm; JWT; xử lý lỗi + log trong Express.
- BE Senior: gửi đúng một email sau thanh toán (outbox/idempotency); cache endpoint đọc nhiều; timeout giờ cao điểm; tách microservice; đổi kiểu cột bảng 50 triệu dòng không downtime.
- QA Fresher: severity vs priority; test mật khẩu 8–20 ký tự; bug report tốt; smoke/retest/regression; black-box vs white-box.
- QA Junior: Selenium flaky; test REST API (Postman); Page Object Model; Cypress + backend chậm; chọn test để tự động hoá trước.
- QA Senior: chiến lược test thanh toán; E2E 90 phút chặn release; performance test 1.000 rps; bug nghiêm trọng lọt production; đo chất lượng ngoài đếm bug.

**Đánh đổi cần biết:** kho thật chỉ còn **5 câu mỗi vị trí × cấp độ** (trước là ~17 câu template). Người luyện nhiều buổi liên tiếp sẽ hết câu mới nhanh hơn: selection có loại câu hỏi gần đây, rồi lấy cấp độ lân cận, cuối cùng mới để AI sinh/cá nhân hoá (tốn token hơn). Chất lượng được ưu tiên hơn số lượng; mở rộng kho bằng trang admin (AI draft → review → PUBLISHED).

**Kiểm chứng:** `npx vitest run tests/question-bank` 17/17; xem mục kiểm chứng chung dưới đây.

**Hội đồng có thể hỏi:**
- *"Câu hỏi lấy từ đâu, ai đảm bảo chất lượng?"* → Biên soạn tay theo vị trí và cấp độ, có rubric (ý chính + trọng số) cho từng câu; test dữ liệu tự động chặn các lỗi cơ học (alias lặp câu hỏi, alias không khớp được, đáp án mẫu không trúng rubric của chính nó); chủ dự án duyệt nội dung chuyên môn.
- *"Sao không để AI sinh hết?"* → Tốn token mỗi buổi, kết quả không ổn định, khó chấm 0 token. Ngân hàng cố định cho phép `AnswerAssessor` quyết định hỏi nối tiếp/đổi độ khó mà không gọi AI; AI chỉ dùng để cá nhân hoá theo CV/JD.
- *"Sửa câu hỏi có làm hỏng phiên cũ không?"* → Không. Mỗi phiên lưu bản sao câu đã hỏi (`InterviewQuestion`); câu trong ngân hàng tăng `version` khi đổi nội dung.

### H1. Bộ đánh giá độ phủ (`AnswerAssessor`) không còn bị "lừa" bằng cách nhắc lại câu hỏi ✅

**Vấn đề.** `AnswerAssessor` (0 token) quyết định hỏi nối tiếp / sang câu / đổi độ khó và cho điểm sơ bộ (C1). Trước đây: (1) alias hoặc từ khoá nhãn **có sẵn trong câu hỏi** vẫn được tính, nên nhắc lại câu hỏi là "trúng" ý chính; (2) mọi câu đều được cộng điểm khi có chữ số hoặc "tôi/mình/I/we", kể cả câu lý thuyết; (3) độ dài đếm cả từ lặp, nên nói một câu 10 lần được tính là "dài"; (4) câu kỹ thuật không trúng ý nào vẫn có thể ra OK (0,4 × độ cụ thể ≈ 0,3).

**Cách sửa** ([`src/services/conversation/AnswerAssessor.ts`](../src/services/conversation/AnswerAssessor.ts)):

| Thay đổi | Chi tiết |
|---|---|
| Loại chữ của câu hỏi | Đầu vào mới `questionText` (en, vi). Alias nằm trong câu hỏi bị bỏ; từ khoá nhãn có trong câu hỏi bị bỏ khỏi **cả tử lẫn mẫu** của phép "≥ 50% từ khoá". Câu nối tiếp loại cả chữ của câu chính (`parentTextOf` trong `ConversationService`). |
| Thưởng chi tiết cá nhân có điều kiện | Đầu vào mới `phase`, `questionType`. Số liệu + ngôi thứ nhất (+0,15 mỗi loại) chỉ cộng khi phase là OPENING / CV_DEEP_DIVE, loại DISCOVERY, hoặc câu không có ý chính (câu cá nhân hoá). |
| Độ dài theo số từ khác nhau | `specificityOf` nhận số từ **khác nhau** thay vì tổng số từ. |
| Trần cho câu không trúng ý nào | Câu kỹ thuật có ý chính mà trúng 0 ý → `coverage ≤ NO_KEY_POINT_CAP = 0,15` → WEAK. Câu về bản thân không bị trần này. |
| Lỗi có sẵn phát hiện khi viết test | `normalize()` giữ dấu "." (để giữ "node.js"), nên alias ngắn đứng cuối câu ("…kiểu btree.") không bao giờ khớp nguyên từ. Thêm `normalizeText` bỏ dấu chấm cuối từ trước khi so. |

Nơi gọi truyền thêm ngữ cảnh: [`ConversationService.planNext`](../src/services/conversation/ConversationService.ts) (nội dung câu hiện tại + câu chính nếu là câu nối tiếp, `phase`, `type`), [`provisional-evaluation.ts`](../src/services/interview/provisional-evaluation.ts) + [`InterviewOperationProcessor.computeProvisionalEvaluation`](../src/services/interview/InterviewOperationProcessor.ts) (`content`, `type`).

**Dữ liệu sửa kèm:** ý chính câu mở đầu (`DISCOVERY_KEY_POINTS`) chuyển từ seed sang `question-bank-curated.data.ts` để test được; alias `nam 20` (bị `normalize` cắt thành "nam", khớp mọi chữ "năm") thay bằng `nam ngoai`, `last year`, `san pham`. Câu `QC-QA-FRESHER-04` trước đây "trúng" nhờ chữ "smoke"/"regression" vốn có trong câu hỏi; thêm alias thật (`fresh build`, `essential flow`, `automated`, `existing functionality`). Fixture `conversation-turns.integration` dùng alias `vai tro`/`role` trùng câu hỏi: đổi thành `vai tro cua toi`, `my role`, `phu trach`.

**Test:**
- Mới [`tests/interview/answer-assessor-trick.unit.test.ts`](../tests/interview/answer-assessor-trick.unit.test.ts) (8 test, dùng câu thật của C2): lặp lại câu hỏi (vi, en, lặp 2 lần) → WEAK, trúng 0 ý; nói chung chung dài có "tôi" + số liệu → WEAK, ≤ 0,15; ví dụ trong báo cáo đánh giá ("props và state là quan trọng, ví dụ trong dự án 2023 tôi đã dùng") → WEAK; nói lặp 12 lần = nói 1 lần; alias trùng câu hỏi không tính nhưng alias khác vẫn tính; câu đúng ngắn không "tôi"/số liệu vẫn ≥ OK; thưởng cá nhân chỉ ở CV_DEEP_DIVE / DISCOVERY; câu OPENING không trúng ý nào không bị trần.
- `question-bank-curated`: thêm test "mỗi ý chính câu mở đầu còn ≥ 3 alias dùng được với từng câu"; test "đáp án mẫu trúng ≥ 2/3 ý chính" chạy có `questionText` như lúc phỏng vấn thật.

**Giới hạn còn lại (nói thật khi bảo vệ):** đây vẫn là so khớp từ, nên người **liệt kê đúng thuật ngữ mà không hiểu** vẫn có thể được OK/STRONG; ngược lại câu đúng nhưng dùng từ khác hẳn alias sẽ bị thiếu ý (giảm bằng cách thêm alias). Hệ quả chỉ ở mức điều phối buổi phỏng vấn (hỏi nối tiếp hay không, đổi độ khó) và điểm sơ bộ; **điểm chính thức do AI chấm theo rubric cuối buổi**. Câu nối tiếp do AI hoặc ngân hàng viết ra có thể chứa đúng thuật ngữ còn thiếu; khi đó thuật ngữ đó bị loại khỏi so khớp ở lượt nối tiếp (người hỏi đã nói ra thì người trả lời nhắc lại không được tính).

**Hội đồng có thể hỏi:**
- *"Làm sao biết người trả lời hiểu, chứ không chỉ nhắc lại?"* → Ở tầng 0 token: chỉ tính thuật ngữ người trả lời **tự thêm vào** (không có trong câu hỏi), có test cho đúng các kiểu lừa. Ở tầng AI: chấm theo rubric cuối buổi. Hai tầng có vai trò khác nhau: tầng 0 token để điều phối nhanh và miễn phí, tầng AI để chấm.
- *"Sao câu mở đầu lại được cộng điểm khi có số liệu?"* → Câu hỏi về bản thân ("kể về dự án") thì số liệu và "tôi đã…" là dấu hiệu câu trả lời cụ thể. Câu lý thuyết ("props khác state thế nào") thì không, nên đã bỏ thưởng ở đó.

### H3. Hậu kiểm kỹ năng AI trích từ CV ✅

**Vấn đề.** AI trả về danh sách kỹ năng (`skillCode`, `evidence`, `yearsUsed`…); code chỉ kiểm khuôn bằng zod, còn "không bịa" chỉ là lời dặn trong prompt. AI gán `EXPLICIT` / 3 năm cho kỹ năng CV không hề ghi thì Fit Engine nhân hệ số bằng chứng cao (điểm phù hợp bị thổi phồng) và câu CV_DEEP_DIVE hỏi về thứ ứng viên chưa làm.

**Cách sửa:**

| File | Thay đổi |
|---|---|
| [`src/services/intake/skill-text-verification.ts`](../src/services/intake/skill-text-verification.ts) (mới) | `supportedSkillIds(foundInText, parentOf)`: kỹ năng tìm thấy trong chữ CV **cộng toàn bộ kỹ năng cha** (CV ghi React → AI suy ra JavaScript là hợp lệ; có chặn vòng lặp cha-con). `verifySkillsAgainstText`: kỹ năng không được hỗ trợ → `evidence: INFERRED`, `yearsUsed: null`, `strength × 0,5`, `textVerified: false`; có thật → `textVerified: true`, giữ nguyên. |
| [`DocumentExtractionService.extractCandidateProfile`](../src/services/intake/DocumentExtractionService.ts) | Nhánh AI: gọi `SkillNormalizer.findAllExact(chữ CV)` (khớp alias chính xác 1–3 từ, không fuzzy, 0 token) rồi hậu kiểm. Nhánh LEXICAL dò thẳng từ chữ CV nên luôn `true`. `EXTRACTOR_VERSION` = `EXTRACTION_PROMPT_VERSION + "+SV1"`: hồ sơ AI cũ trong cache sẽ được bóc tách lại ở lần tải sau để cũng được hậu kiểm. |
| [`src/models/candidate-profile.model.ts`](../src/models/candidate-profile.model.ts) | Trường `skills[].textVerified` (Boolean, mặc định `null` = hồ sơ cũ, chưa kiểm). |
| [`src/validators/intake.validator.ts`](../src/validators/intake.validator.ts) | Cho phép `textVerified` khi người dùng lưu bảng duyệt (client gửi lại nguyên dòng; schema `strict` sẽ từ chối nếu không khai). |
| [`client/src/features/Intake/ExtractionReview.tsx`](../client/src/features/Intake/ExtractionReview.tsx) + `types/intake.ts` | Nhãn vàng **"Không thấy trong CV"** cạnh kỹ năng `textVerified === false`, tooltip giải thích và gợi ý: có thật thì ghi rõ vào CV, không thì bấm xoá. |

**Vì sao không xoá kỹ năng mà chỉ hạ bằng chứng?** AI có thể suy đúng từ mô tả công việc ("xây dựng API thanh toán" → REST API) mà alias không khớp nguyên văn. Xoá thì mất thông tin đúng; giữ nguyên thì thổi phồng. Hạ bằng chứng + hiện cảnh báo để người dùng quyết là cân bằng. Fit: `evidenceFactor` INFERRED 0,8 (EXPLICIT 1,0), `yearsFit(null)` = 0,6, và `strength` thấp hơn làm giảm hệ số `(0,5 + 0,5 × strength)`.

**Lưu ý:** `computeStrength` cho INFERRED hệ số 1,0 cao hơn EXPLICIT 0,6 (thiết kế cũ: kỹ năng được *mô tả trong kinh nghiệm* là bằng chứng mạnh hơn *chỉ liệt kê*). Vì thế hậu kiểm **không tính lại** `strength` theo evidence mới (sẽ làm nó tăng), mà nhân thẳng 0,5. Fit Engine không đổi logic nên không tăng `ENGINE_VERSION`; hồ sơ đổi thì `inputsHash` của Fit tự đổi.

**Test:**
- Mới [`tests/intake/skill-text-verification.unit.test.ts`](../tests/intake/skill-text-verification.unit.test.ts) (5 test): kỹ năng cha được hỗ trợ bởi kỹ năng con (và chiều ngược lại thì không); dữ liệu cha-con vòng lặp không treo; kỹ năng bịa bị hạ đúng 4 trường; qua `DocumentExtractionService` thật với AI giả khai React (có), JavaScript (suy ra từ React) và Kubernetes (bịa): chỉ Kubernetes bị `textVerified: false`; nhánh LEXICAL mọi kỹ năng `true`.
- Client [`ExtractionReview.test.tsx`](../client/src/features/Intake/ExtractionReview.test.tsx): chỉ dòng `false` có nhãn; `true`, `null`, thiếu trường thì không.

**Giới hạn:** `findAllExact` dựa vào alias trong taxonomy (~229 kỹ năng). Kỹ năng có alias nghèo có thể bị gắn cờ oan (người dùng thấy nhãn và giữ lại được); thêm alias ở trang admin Skill Taxonomy là cách sửa. Kỹ năng trong `experiences[].skillIds` / `projects[].skillIds` chưa hậu kiểm (chỉ `skills[]`, là thứ Fit Engine dùng).

**Hội đồng có thể hỏi:**
- *"Làm sao biết AI không bịa kỹ năng?"* → Không tin lời AI: sau khi AI trả kết quả, code dò lại từng kỹ năng trong chữ của CV (0 token). Không thấy thì hạ bằng chứng trước khi tính điểm phù hợp và báo cho người dùng.
- *"Sao không làm hậu kiểm cho cả JD?"* → Yêu cầu JD bịa ra làm *giảm* điểm phù hợp chứ không thổi phồng, và người dùng đã có bước duyệt yêu cầu JD. Rủi ro chính là phía CV (thổi phồng), nên ưu tiên ở đó.

### C3. Bộ đánh giá độ ổn định / độ đúng của AI chấm điểm ✅ (13/15 lần gọi; ⏳ nhãn chờ chủ dự án duyệt)

**Vấn đề.** Không có số đo nào cho câu hỏi "AI chấm có ổn định và đúng không". Báo cáo đánh giá đặt tiêu chí: độ lệch chuẩn điểm cùng câu trả lời qua 3 lần ≤ 1,0; ≥ 80% điểm rơi đúng khoảng; câu trả lời "lừa" bị chấm thấp; có số token thật.

**Cách làm (theo phương án đã thống nhất cho key Gemini miễn phí):**

| File | Vai trò |
|---|---|
| [`src/scripts/scoring-eval-set.ts`](../src/scripts/scoring-eval-set.ts) | 5 buổi × 5 câu thật của ngân hàng C2 (FE Fresher, BE Fresher, BE Junior, QA Fresher, BE Senior). Mỗi buổi đủ 5 loại câu trả lời: STRONG (7–10), PARTIAL (4–7), WEAK (1–4), REPEAT_QUESTION (0–3), GENERIC (0–3). **Nhãn là ý kiến của người viết, cần chủ dự án duyệt.** |
| [`src/scripts/scoring-eval.ts`](../src/scripts/scoring-eval.ts) + `npm run metrics:scoring-eval` | Mỗi buổi = **1 lần gọi** (5 câu), đúng như production: `evaluateThroughBoundary` → `validateEvaluationResult`, cùng model / nhiệt độ trong `.env`. 3 lần × 5 buổi = 15 lần gọi. Ghi file sau **mỗi** lần gọi (chạy lại thì làm tiếp từ chỗ dừng), giãn cách `--delay` (mặc định 8 giây), gặp hết hạn mức thì dừng ngay. Không in API key / nội dung. `--report` dựng lại báo cáo, `--max-calls N` để chẩn đoán. |
| [`docs/metrics/scoring-eval.md`](metrics/scoring-eval.md) (sinh tự động) + `scoring-eval-results.json` | Báo cáo + kết quả thô. |
| [`tests/ai/scoring-eval.unit.test.ts`](../tests/ai/scoring-eval.unit.test.ts) | Không gọi AI: dữ liệu hợp lệ, dữ liệu đi qua được ranh giới prompt, báo cáo tính đúng SD / tỉ lệ / thứ hạng. |

**Kết quả** (`gemini-3.6-flash`, nhiệt độ 0,5, `SEC03-v4`, 13/15 lần gọi; 2 lần cuối dừng vì hết hạn mức ngày, chạy lại lệnh hôm sau để làm nốt):

| Tiêu chí | Ngưỡng | Đo được | |
|---|---|---|---|
| Độ lệch chuẩn cùng câu trả lời | ≤ 1,0 | TB 0,20; lớn nhất 0,71; 25/25 câu đạt | ✅ |
| Điểm rơi đúng khoảng kỳ vọng | ≥ 80% | 98,5% (64/65) | ✅ |
| Câu "lừa" (lặp câu hỏi / chung chung) bị chấm 0–3 | 100% | 100% (26/26), TB 0,8 và 0,6 | ✅ |
| Thứ hạng trong buổi: tốt > một phần > yếu ≥ lừa | 0 vi phạm | 1 vi phạm: S5 câu WEAK (microservices "tách mỗi bảng thành một service") được 0,5, thấp hơn câu chung chung (1,0) | ❌ (nhẹ) |
| Token / lần chấm 1 buổi | có số thật | TB 3.342 (1.744 vào, 1.598 ra) | ✅ |

Đọc kết quả cho đúng: vi phạm thứ hạng duy nhất là giữa hai câu đều dưới 1 điểm; câu WEAK đó **sai kiến thức** (khuyên tách sớm, mỗi bảng một service), nên AI chấm thấp hơn câu "nói chung chung không sai gì" là hợp lý. Đây là chỗ nên xem lại **nhãn** (có thể xếp nó vào nhóm 0–3) hơn là sửa prompt. Điểm STRONG luôn 10 (13/13): AI không phân biệt "tốt" với "rất tốt" trên bộ này; muốn đo vùng 7–9 cần thêm câu trả lời "tốt nhưng thiếu một ý".

**Hai lỗi production phát hiện nhờ chạy thật (đã sửa, commit riêng):**
1. **Chấm điểm bị cắt JSON** (`d8e326e`). Lần chạy đầu 4/5 buổi lỗi `AI_OUTPUT_INVALID`. Thêm log mã lý do (trước đó nhánh này im lặng) thì thấy `PROVIDER_FINISH_MAX_TOKENS` dù output chỉ ~1.000 token: `gemini-3.6-flash` có "suy nghĩ", và token suy nghĩ cũng tính vào `maxOutputTokens` (3.072). Sửa: env `GEMINI_THINKING_BUDGET` (mặc định 1024) được gửi kèm (`thinkingConfig`) và **cộng thêm** vào `maxOutputTokens`, để phần JSON vẫn giữ đủ ngân sách cấu hình. Sau khi sửa: 13/13 lần gọi không bị cắt. **Ý nghĩa:** trước bản sửa, buổi phỏng vấn thật có câu trả lời dài cũng sẽ chấm lỗi y như vậy.
2. **Lỗi provider bị phân loại sai nên không được thử lại.** `classifyProviderError` đọc `error.status ?? error.statusCode`, nhưng `AppError.status` là chuỗi `'fail'`/`'error'`, nên mã 503 của `AppError` không bao giờ được đọc. Mọi lỗi đã qua `providerRetry` (timeout, 5xx, 429) đều bị coi là "output sai, không thử lại" → worker cho phiên FAILED ngay. Sửa: `providerRetry` ném 3 mã riêng (`AI_PROVIDER_UNAVAILABLE` tạm thời → thử lại; `AI_PROVIDER_REJECTED` lỗi vĩnh viễn như key sai → không; `AI_QUOTA_EXHAUSTED` hết hạn mức ngày → không, báo `AI_RATE_LIMITED`); classifier đọc `AppError` theo mã và chỉ nhận `status` kiểu số. Kiểm chứng ngay trên Gemini: lần chạy cuối gặp hết hạn mức ngày, script dừng sau đúng 1 request với mã `AI_RATE_LIMITED`. (Liên quan tới ghi chú "còn mở" ở Phase 1 về cách phân loại `AppError` từ provider: nay đã xử lý theo mã.)

**Hội đồng có thể hỏi:**
- *"Làm sao biết AI chấm ổn định?"* → Chấm lại cùng 25 câu trả lời 3 lần (13/15 lần gọi xong): độ lệch chuẩn trung bình 0,2 điểm, lớn nhất 0,71 (thang 10), dưới ngưỡng 1,0 đặt ra trước khi đo. Số liệu và script để chạy lại có trong repo.
- *"Đúng so với cái gì?"* → So với khoảng điểm người gán cho 5 loại câu trả lời; 98,5% điểm rơi đúng khoảng. Hạn chế: nhãn do một người gán, bộ nhỏ (25 câu), chỉ tiếng Việt, chỉ một model.
- *"Sao không chấm nhiều hơn?"* → Key Gemini miễn phí có hạn mức ngày; mỗi lần gọi chấm cả 5 câu (đúng như production) nên 15 lần gọi là đủ cho 3 vòng. Script chạy tiếp được nên có thể tăng `--runs` qua nhiều ngày.

## Phase 3 (nhánh `feature/REVIEW-3-du-lieu-ca-nhan-va-bao-mat`)

### M3. Xoá tài khoản + job retention chạy thử hằng ngày ✅

**Vấn đề.** Không có cách nào để người dùng xoá tài khoản và dữ liệu cá nhân (checklist P1-3; `docs/data-retention.md` ghi "not yet wired"). `DataRetentionService` viết xong nhưng không job nào gọi.

**Cách sửa:**

| File | Thay đổi |
|---|---|
| [`src/services/auth/account-deletion.ts`](../src/services/auth/account-deletion.ts) (mới) | `deleteAccount(userId, { password?, confirmation? })`. **Xác nhận lại**: tài khoản có mật khẩu → bcrypt so mật khẩu (sai → 400 `ACCOUNT_DELETE_PASSWORD_INVALID`); tài khoản chỉ Google → phải gõ `XOA TAI KHOAN` (sai → 400 `ACCOUNT_DELETE_CONFIRMATION_INVALID`). Sau đó **một transaction** xoá 17 loại bản ghi: phiên phỏng vấn + câu hỏi, bản nộp, kết quả chấm, outbox, OperationRecord, ProviderUsageAttempt, UserQuotaLedger; CandidateProfile, JobRequirementProfile, FitAssessment (gồm bản nháp CV theo JD); quota phỏng vấn / tải JD-CV / giọng nói; RefreshToken, PasswordResetOtp; cuối cùng User. Trả số bản ghi đã xoá theo loại. Log `account.deleted` chỉ có tổng số + `actorIdHash`. |
| [`routes/profile.route.ts`](../src/routes/profile.route.ts), [`controllers/profile.controller.ts`](../src/controllers/profile.controller.ts), [`validators/profile.validator.ts`](../src/validators/profile.validator.ts) | `DELETE /api/v1/profile` (bắt buộc đăng nhập; body strict, trường lạ → 400). |
| [`src/domain/jobs/handlers/RetentionDryRunJobHandler.ts`](../src/domain/jobs/handlers/RetentionDryRunJobHandler.ts) (mới) + `server.ts`, `config/di.ts` | Job `RETENTION_DRY_RUN` mỗi 24 giờ gọi `runRetentionBatch({ dryRun: true, limit: 100 })`, log `retention.dry_run` (số phiên quá hạn xoá nội dung / xoá hẳn). **Không xoá gì**; xoá thật vẫn cần `RETENTION_MUTATION_ENABLED` + `RETENTION_APPROVAL_ID` và một quyết định riêng. Lỗi chỉ log `retention.failed`. |
| Client [`features/Profile/DeleteAccountSection.tsx`](../client/src/features/Profile/DeleteAccountSection.tsx) (mới) + `ProfilePage.tsx`, `auth/apiClient.ts` | Khối "Xoá tài khoản" cuối trang hồ sơ: nói rõ dữ liệu nào bị xoá; ô mật khẩu hoặc ô gõ cụm xác nhận; nút chỉ bật khi đã nhập; xong thì xoá phiên trên trình duyệt và về `/login`. Client không biết tài khoản có mật khẩu hay không nên hiện cả hai ô; server dùng ô phù hợp. |
| Tài liệu | `openapi-auth-profile.json` (thêm `delete`), `data-retention.md` (bảng dữ liệu + mục CV + mục "Runtime gate"), sơ đồ luồng "Hồ sơ cá nhân", "Outbox & job", "Script bảo trì", README 7 thư mục. |

**Test:**
- [`tests/auth/account-deletion.integration.test.ts`](../tests/auth/account-deletion.integration.test.ts) (5 test, replica set thật vì dùng transaction): cần đăng nhập; sai mật khẩu không xoá gì; đúng mật khẩu → **mỗi collection trong 16 collection còn đúng 1 bản ghi của người kia**, User bị xoá, token cũ gọi `/profile` ra 401; tài khoản Google phải gõ đúng cụm xác nhận (không phân biệt hoa thường); trường lạ bị từ chối.
- [`tests/security/retention-dry-run-job.unit.test.ts`](../tests/security/retention-dry-run-job.unit.test.ts): job luôn gọi `dryRun: true`; lỗi không ném.
- Client [`DeleteAccountSection.test.tsx`](../client/src/features/Profile/DeleteAccountSection.test.tsx): nút chỉ bật khi đủ điều kiện; thành công gọi `onDeleted`; lỗi hiện thông báo.

**Giữ lại có chủ đích (không xoá khi xoá tài khoản):** `AuditLog` của thao tác admin (người dùng thường không có), `RetentionRun` (chỉ số đếm, không có danh tính), log ứng dụng (đã lọc, vòng đời 30 ngày), bản sao lưu (≤ 90 ngày). Đã ghi trong `data-retention.md`.

**Hội đồng có thể hỏi:**
- *"Xoá giữa chừng bị lỗi thì sao?"* → Cả 17 lệnh xoá nằm trong một transaction MongoDB (đó là lý do dự án bắt buộc replica set): lỗi ở đâu thì quay lại toàn bộ, không có trạng thái "xoá một nửa".
- *"Kẻ lấy được token có xoá được tài khoản người khác không?"* → Chỉ xoá được tài khoản của chính token đó, và vẫn phải nhập đúng mật khẩu (hoặc gõ cụm xác nhận với tài khoản Google). Id người dùng lấy từ token, không nhận từ body.
- *"Sao job retention chỉ chạy thử?"* → Xoá dữ liệu theo thời hạn là quyết định chính sách (cần người có thẩm quyền duyệt thời hạn). Job hằng ngày cho số liệu thật để duyệt; bật xoá thật cần hai biến môi trường, không thể vô tình bật khi deploy.

### T1. Test flaky 10.7 "Race Refresh vs Logout" ✅ (lỗi ở test, không phải ở code)

**Vấn đề.** `tests/auth/auth.integration.test.ts` 10.7 fail ngẫu nhiên (~4/10 lần, đo 20/11/2026), được ghi là "flaky đã biết".

**Nguyên nhân (đo lại 25/11):** lần fail luôn là `expected [200, 200] to have a length of 1`. Test đòi **đúng một** trong hai request (logout, refresh chạy song song) trả 200. Nhưng [`logoutUser`](../src/services/auth/refresh-logout.ts) cố ý **idempotent**: gặp token đã bị thu hồi thì trả 200 mà không đổi gì. Test 10.7a ngay bên dưới khẳng định đúng hành vi đó ("refresh trước, logout token cũ → 200, token thay thế vẫn dùng được"). Vậy khi refresh xoay vòng xong trước lúc logout đọc token, cả hai cùng 200 là **đúng thiết kế**; test tự mâu thuẫn với 10.7a.

**Cách sửa:** chỉ sửa test, kiểm theo **bất biến** thay vì theo số request trả 200:
- refresh 401 (logout thắng) → logout phải 200 và không còn refresh token nào sống trong phiên;
- refresh 200 (refresh thắng) → logout 200 (đến sau) hoặc 401 (thua tranh chấp, mã `AUTH_INVALID_REFRESH_TOKEN`); đúng 1 token sống, chính là token thay thế, và dùng tiếp được.

**Kiểm chứng:** chạy riêng 10 lần liên tiếp: 10/10 pass (trước khi sửa, 6 lần chạy có 3 lần fail).

**Lưu ý cho bảo vệ:** khi refresh thắng, người dùng bấm "Đăng xuất" vẫn còn một token thay thế sống ở phía server. Client đã xoá phiên phía trình duyệt khi đăng xuất, nhưng nếu response refresh về sau thì client có thể lưu lại token đó. Đây là hệ quả của thiết kế "logout chỉ thu hồi đúng token được gửi" (10.7a), không đổi trong đợt này; chuyển refresh token sang cookie HttpOnly (M7) giảm bớt rủi ro phía client.

### M7. Refresh token qua cookie HttpOnly ✅

**Vấn đề.** Refresh token (sống 7 ngày) nằm trong `sessionStorage` của trình duyệt: mã JavaScript nào chạy được trên trang (XSS, thư viện bị chèn mã) cũng đọc được và mang đi dùng ở máy khác.

**Cách làm (giữ tương thích ngược):**

| File | Thay đổi |
|---|---|
| [`src/utils/refresh-cookie.ts`](../src/utils/refresh-cookie.ts) (mới) | Client gửi header **`X-Refresh-Transport: cookie`** thì: `deliverAuthResult` đặt cookie `me_refresh_token` (`HttpOnly; SameSite=Strict; Path=/api/v1/auth`, `Secure` ở production, hết hạn theo `exp` của token) và **bỏ `refreshToken` khỏi body**; `useRefreshCookie` (trước validate ở `/refresh`, `/logout`) lấy token từ cookie khi body không có. Không có header → cookie bị bỏ qua, luồng body cũ giữ nguyên (test, script). Đọc cookie bằng tay, không thêm thư viện. |
| [`controllers/auth.controller.ts`](../src/controllers/auth.controller.ts), [`routes/auth.route.ts`](../src/routes/auth.route.ts) | Đăng ký / đăng nhập / Google / refresh trả kết quả qua `deliverAuthResult`; logout ở chế độ cookie **luôn xoá cookie** (kể cả token sai). |
| [`src/app.ts`](../src/app.ts) | CORS `credentials: true` (vẫn chỉ cho origin trong `CORS_ALLOWED_ORIGINS`). |
| Client [`auth/session.ts`](../client/src/auth/session.ts) | Không còn lưu refresh token. `sessionStorage` chỉ giữ cờ `ME_ai_session = "1"` (`setSessionHint` / `hasSessionHint`) để biết khi tải lại trang có nên gọi refresh; xoá khoá token kiểu cũ nếu còn sót. |
| Client [`auth/apiClient.ts`](../client/src/auth/apiClient.ts), `AuthBootstrap.tsx`, `LoginPage.tsx`, `RegisterPage.tsx`, `types.ts` | Mọi request `auth/*` gửi header trên + `credentials: "include"`; refresh / logout gửi body rỗng. |

**Vì sao an toàn trước CSRF?** (1) `SameSite=Strict`: trình duyệt không gửi cookie trong request khởi phát từ site khác. (2) Server chỉ đọc cookie khi request **có header tuỳ chỉnh**; header tuỳ chỉnh bắt trình duyệt gửi preflight CORS, và origin lạ bị CORS chặn, nên form hay script ở site khác không tạo được request hợp lệ. (3) `Path=/api/v1/auth`: cookie không đi kèm các API khác.

**Dev và production:** dev chạy client `localhost:5173` gọi `localhost:3000`, khác cổng nhưng **cùng site** (`localhost`), nên cookie `SameSite=Strict` vẫn được gửi khi có `credentials: "include"`. Production dùng HTTPS nên có `Secure`.

**Test:**
- Mới [`tests/auth/refresh-cookie.integration.test.ts`](../tests/auth/refresh-cookie.integration.test.ts) (7 test): Set-Cookie đủ thuộc tính và body không chứa token; refresh bằng cookie xoay vòng token, cookie cũ dùng lại → 401; **cookie không kèm header → 400, không dùng cookie**; logout thu hồi token và xoá cookie (Expires 1970); logout token sai vẫn xoá cookie; không có header thì luồng body cũ giữ nguyên; preflight CORS trả `Access-Control-Allow-Credentials: true`.
- Client: `apiClient.test.ts` thêm 3 test (refresh gửi header + `credentials` + body rỗng, sessionStorage chỉ còn cờ; không có cờ thì không gọi refresh; xoá token kiểu cũ); sửa `ProtectedRoute.test`, `PasswordRecoveryPage.test` theo API mới.
- 69 test auth cũ (luồng body) pass nguyên trạng.

**Kiểm chứng:** backend 826/827 (chỉ `google-identity` #3 có sẵn), client 172/172, `tsc`, `eslint` sạch.

**Giới hạn:** access token vẫn nằm trong bộ nhớ JS (15 phút), XSS vẫn dùng được trong lúc trang mở, nhưng không mang refresh token đi được nữa. Chưa thử trên trình duyệt thật (chỉ test tự động); nên đăng nhập thử một lần sau khi pull (DevTools → Application → Cookies phải thấy `me_refresh_token` có dấu HttpOnly).

**Hội đồng có thể hỏi:**
- *"Sao không bỏ hẳn refresh token trong body?"* → Giữ cho client không phải trình duyệt (test tự động, script) và để chuyển đổi không phá 69 test hiện có. Trình duyệt luôn dùng chế độ cookie nên body của trình duyệt không bao giờ chứa token.
- *"Cookie có làm lộ token khi gọi API khác không?"* → Không: `Path=/api/v1/auth` nên cookie chỉ đi kèm request xác thực.

### T2. Coverage `services/fit/**` đạt ngưỡng 90% ✅

**Vấn đề.** `npm run test:coverage` (bước CI) fail sẵn từ trước: nhánh `services/fit/**` 76,11% < ngưỡng 90% (đo 20/11 và đo lại 25/11, cùng số). Nghĩa là pipeline CI không thể xanh.

**Cách làm:** chỉ thêm test, không đổi code. Đo từng file để chọn chỗ thiếu nhiều nhất (`TailoredCvService` thiếu 86 nhánh, `FitAssessmentService` 29, `CvTailoringService` 26):

| Test mới | Phủ gì |
|---|---|
| [`tests/fit/tailored-cv-branches.unit.test.ts`](../tests/fit/tailored-cv-branches.unit.test.ts) (13) | Dựng bản nháp CV theo JD khi có / không có insights, đổi tên kỹ năng theo JD (RENAME), định dạng mốc năm, chọn vị trí chèn bullet (dự án / kinh nghiệm / không có), ưu tiên gợi ý AI đã lưu, làm sạch bản nháp (cắt độ dài, che email/SĐT), điểm ước tính bỏ qua bullet còn `[chỗ trống]`, `get / save / list` qua repository giả (người khác → 404). |
| [`tests/fit/cv-tailoring-service.unit.test.ts`](../tests/fit/cv-tailoring-service.unit.test.ts) (10) | Gợi ý viết lại: 409 khi cần xác nhận trước, 404 khi không áp dụng; giữ gợi ý AI hợp lệ, loại câu bịa số liệu / bịa kỹ năng / không đổi gì; AI lỗi → câu mẫu; chọn đoạn CV gốc theo vị trí gap; xác nhận CONFIRM thay câu trả lời cũ; so sánh trước / sau. |
| [`tests/fit/fit-comparison.unit.test.ts`](../tests/fit/fit-comparison.unit.test.ts) (1) | Cải thiện / giảm theo độ khớp hoặc theo bậc trạng thái, yêu cầu chỉ có ở một phía, thứ tự và số đếm. |
| Thêm 3 test vào [`fit-assessment-service.unit.test.ts`](../tests/fit/fit-assessment-service.unit.test.ts) | Lộ trình học (mỗi kỹ năng một mục, ưu tiên MUST/NICE/PLUS, "A hoặc B"), `buildContext` với hồ sơ thiếu trường, `buildSkillPresence` / `confirmationMap`. |

**Kết quả:** nhánh `services/fit/**` **76,11% → 90,94%** (693/762) trên cả suite; `npm run test:coverage` không còn lỗi ngưỡng nào. Backend 853/854.

**Lưu ý:** CI vẫn chưa xanh hoàn toàn vì test có sẵn `google-identity` #3 (email `ME` viết hoa từ commit đổi tên VTI→ME, ghi trong `CLAUDE.md`). Đó là việc riêng, chưa sửa trong đợt này.

## Phase 4 (nhánh `feature/REVIEW-4-trai-nghiem-vong-luyen-tap`)

### M2. Bỏ dở / kết thúc sớm / tiếp tục phiên ✅

**Vấn đề.** Không có cách huỷ hay bỏ dở phiên: không có route nào ngoài nộp bài, model không có hạn phiên. Phiên `IN_PROGRESS` nằm mãi trong lịch sử. Vì chưa bao giờ kết thúc nên phiên đó không có `terminalAt`, cũng không bao giờ tới mốc xoá dữ liệu (retention chỉ quét phiên đã kết thúc).

**Luồng mới:**

```
Người dùng bấm "Kết thúc buổi" (phòng hội thoại hoặc phòng bài thi)
  → hộp xác nhận: [Chấm phần đã trả lời] (chỉ phiên hội thoại, ≥ 2 câu chính) | [Bỏ phiên, không chấm] | [Tiếp tục]
  → POST /interviews/:id/abandon  { expectedVersion, evaluateAnswered }  + Idempotency-Key
      → InterviewAbandonmentService.abandon (MỘT transaction)
          cùng khoá + cùng nội dung → trả lại kết quả cũ; cùng khoá khác nội dung → 409 IDEMPOTENCY_CONFLICT
          trạng thái ∉ {PENDING, IN_PROGRESS} → 409 INTERVIEW_NOT_ABANDONABLE; version lệch → 409 STATE_CONFLICT
          evaluateAnswered:
            đủ ≥ 2 câu chính → enqueueEvaluation(câu MAIN + FOLLOW_UP đã trả lời, bỏ câu đang hỏi dở)
                              → CAS IN_PROGRESS → EVALUATING, endedEarly = true            → 202
            không đủ / phiên bài thi → 409 EARLY_EVALUATION_NOT_ALLOWED (transaction huỷ, không để lại gì)
          không: CAS {status, version} → ABANDONED (abandonReason USER) + mốc retention 30 / 365 ngày → 200
Job INTERVIEW_INACTIVITY_SWEEP (mỗi giờ) → expireInactive: PENDING / IN_PROGRESS có updatedAt cũ hơn
  INTERVIEW_INACTIVITY_HOURS (mặc định 24) → CAS từng phiên → ABANDONED (abandonReason INACTIVE)
Lịch sử: IN_PROGRESS → nút "Tiếp tục" (mở lại phòng, câu trả lời đã lưu trên server); ABANDONED → "Đã bỏ dở" / "Tự đóng", không mở được
```

**File thay đổi:**

| File | Thay đổi |
|---|---|
| [`src/services/interview/InterviewAbandonmentService.ts`](../src/services/interview/InterviewAbandonmentService.ts) (mới) | `abandon(...)` và `expireInactive(hours)` như luồng trên. Dùng lại `transaction`, `enqueueEvaluation`, `sha256`, `canonicalize` của `InterviewWorkflowService` (không chép lại logic Outbox). |
| [`src/domain/jobs/handlers/InterviewInactivityJobHandler.ts`](../src/domain/jobs/handlers/InterviewInactivityJobHandler.ts) (mới) + `server.ts`, `config/di.ts` | Job `INTERVIEW_INACTIVITY_SWEEP` lên lịch "1 hour"; log `interview.inactivity_sweep` (số phiên đã đóng), lỗi chỉ log `interview.inactivity_sweep_failed`. |
| [`domain/interview/types.ts`](../src/domain/interview/types.ts), [`constants.ts`](../src/domain/interview/constants.ts) | `InterviewStatus` thêm `ABANDONED` (bảng "bước chuyển → hàm" thêm 3 dòng); `MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION = 2`. |
| [`models/interview-session.model.ts`](../src/models/interview-session.model.ts), [`models/operation-record.model.ts`](../src/models/operation-record.model.ts) | Phiên thêm `abandonedAt`, `abandonReason` (`USER` / `INACTIVE`), `endedEarly`; OperationRecord thêm action `ABANDON_SESSION` (biên nhận SUCCEEDED, hết hạn sau 7 ngày, worker không nhận). |
| [`routes/interview.route.ts`](../src/routes/interview.route.ts), [`validators/interview.validator.ts`](../src/validators/interview.validator.ts), [`controllers/interview.controller.ts`](../src/controllers/interview.controller.ts) | `POST /:id/abandon` (bắt buộc Idempotency-Key + `expectedVersion`; giới hạn tần suất chung với lưu nháp); lịch sử lọc được `status=ABANDONED`; SSE coi ABANDONED là trạng thái cuối. |
| [`repositories/interview.repository.ts`](../src/repositories/interview.repository.ts) | Trả `abandonReason`, `endedEarly` ở chi tiết phiên và lịch sử; **analytics bỏ phiên `endedEarly`**. |
| [`services/retention/retention-policy.ts`](../src/services/retention/retention-policy.ts) | `TERMINAL_STATUSES` thêm `ABANDONED`, nên phiên bỏ dở cũng tới mốc xoá dữ liệu. |
| [`config/env.ts`](../src/config/env.ts), `.env.example` | `INTERVIEW_INACTIVITY_HOURS` (mặc định 24, số nguyên ≥ 1). |
| [`infrastructure/logging/logger.ts`](../src/infrastructure/logging/logger.ts) | Thêm 3 sự kiện. **Sửa lỗi của chính M3:** logger chỉ in các trường số có trong danh sách cố định, mà `deleted`, `contentEligible`, `recordEligible` chưa có trong danh sách → log `account.deleted` / `retention.dry_run` trước đây **không có số đếm nào**. Đã thêm 3 trường đó và `expired`. |
| [`scripts/token-baseline-report.ts`](../src/scripts/token-baseline-report.ts) | Bỏ `ABANDON_SESSION` khỏi báo cáo token (không gọi AI). |
| Client [`features/InterviewRoom/components/AbandonSessionControl.tsx`](../client/src/features/InterviewRoom/components/AbandonSessionControl.tsx) (mới) | Nút "Kết thúc buổi" + hộp xác nhận; nói rõ lượt phỏng vấn ngày **không được hoàn**. Gắn vào `ConversationRoom` (đếm câu chính đã trả lời) và `ExamRoom` trong `InterviewRoom.tsx` (chỉ "Bỏ phiên"). |
| Client `services/api/interviewApi.ts`, `InterviewRoom/hooks/useInterviewSession.ts`, `InterviewHistory/HistoryTable.tsx`, `HistoryFilters.tsx`, `pages/InterviewResultPage.tsx` | API `abandonSession` (khoá chống trùng gắn version + lựa chọn); mở phiên ABANDONED → báo "đã bỏ phiên / tự đóng"; lịch sử: "Tiếp tục", "Đã bỏ dở", "Tự đóng (quá lâu không hoạt động)", "Hoàn thành (kết thúc sớm)"; trang kết quả phiên kết thúc sớm có ghi chú và chỉ liệt kê câu đã trả lời. |
| Tài liệu | `openapi.yaml` (endpoint mới + enum), `data_model.md`, sơ đồ trạng thái `architecture.md`, sơ đồ luồng mới **"Bỏ dở / kết thúc sớm / tiếp tục phiên"** (`flows/interview/abandon-resume.ts`, 28 chức năng), README 5 thư mục. |

**Quyết định thiết kế (để trả lời hội đồng):**
- **Không cho bỏ khi GENERATING / EVALUATING:** lúc đó worker đang giữ lệnh trong Outbox. Bỏ giữa chừng thì worker xong việc vẫn CAS vào một phiên đã ABANDONED (CAS sẽ trượt, nhưng lệnh và quota giữ chỗ bị treo). Đợi vài giây cho xong rồi bỏ thì đơn giản và an toàn hơn.
- **Không hoàn lượt phỏng vấn ngày:** lượt bị trừ lúc sinh câu hỏi, và AI đã chạy thật. Nếu hoàn thì người dùng có thể tạo rồi bỏ liên tục để lấy câu hỏi mà không bị giới hạn. Phiên PENDING chưa sinh câu hỏi nên chưa bị trừ gì.
- **Ngưỡng 2 câu chính khi chấm sớm:** 1 câu không đủ để nhận xét cả buổi (4 chiều kỹ năng, lộ trình học). Phiên bài thi không cần "chấm sớm" vì nộp bài với câu bỏ trống đã có sẵn.
- **Phiên kết thúc sớm không vào analytics:** điểm tính bằng cùng công thức (`scoring.ts`) nhưng trên 2–4 câu nên không so sánh được với buổi đủ 5 chủ đề. Nếu tính vào thì người dùng có thể dừng sau 2 câu tốt để kéo điểm trung bình lên.
- **Job dùng CAS từng phiên theo version:** job đọc danh sách xong mà người dùng trả lời đúng lúc đó thì version đổi, CAS trượt, phiên giữ nguyên. Test giả lập đúng tình huống này.

**Test:**
- Mới [`tests/interview/session-abandon.integration.test.ts`](../tests/interview/session-abandon.integration.test.ts) (7 test, replica set thật):
  - Bỏ phiên → ABANDONED + mốc retention đúng 30 ngày; không tạo Outbox / quota.
  - Gửi lặp cùng khoá → `replayed`; cùng khoá khác nội dung → 409; bỏ lần hai → 409; lịch sử lọc được ABANDONED.
  - Sai version → 409; đang EVALUATING → 409; thiếu Idempotency-Key → 400; người khác → 403.
  - Kết thúc sớm 2 câu chính → bản nộp đúng 3 câu (2 chính + 1 nối tiếp, **không có câu đang hỏi**) → worker chấm → COMPLETED 6/10, `endedEarly`, **analytics = 0 phiên**.
  - 1 câu chính hoặc phiên bài thi → 409, transaction huỷ sạch (không OperationRecord / bản nộp).
  - Job chỉ đóng PENDING / IN_PROGRESS quá hạn, không đụng phiên mới hoặc đã COMPLETED.
  - CAS: phiên đổi version trong lúc quét thì không bị đóng.
  - Logger giữ các trường số đếm.
- Client mới [`AbandonSessionControl.test.tsx`](../client/src/features/InterviewRoom/components/AbandonSessionControl.test.tsx) (4 test): phiên bài thi chỉ có bỏ phiên; < 2 câu chính không có nút chấm; ≥ 2 câu gọi API với `evaluateAnswered = true`; API lỗi giữ hộp thoại và hiện lỗi.
- Client `InterviewHistoryPage.test.tsx`: IN_PROGRESS hiện nút "Tiếp tục"; thêm test ABANDONED ("Đã bỏ dở" / "Tự đóng", nút bị khoá) và "Hoàn thành (kết thúc sớm)".

**Kiểm chứng:** backend 860/861 (chỉ `google-identity` #3 có sẵn), client 177/177, `tsc` + `eslint` sạch.

**Hội đồng có thể hỏi:**
- *"Người dùng đóng tab giữa chừng thì sao?"* → Phiên vẫn IN_PROGRESS, câu trả lời từng lượt đã lưu trên server, lịch sử có nút "Tiếp tục". Không quay lại trong 24 giờ thì job đóng phiên (ABANDONED, INACTIVE) và phiên đi vào vòng đời retention như mọi phiên kết thúc.
- *"Bấm 'Bỏ phiên' hai lần (mạng chập chờn) có sao không?"* → Khoá chống trùng gắn với version + lựa chọn, nên lần bấm thứ hai dùng lại khoá cũ và nhận lại đúng kết quả cũ (`replayed: true`), không tạo lệnh thứ hai.
- *"Vì sao có hai đường vào ABANDONED mà không sợ tranh chấp?"* → Cả hai đều là CAS theo `{status, version}`. Lệnh nào tới trước thì thắng, lệnh sau trượt (người dùng nhận 409, job bỏ qua phiên đó).

### KP. Trang kết quả hiện ý chính đã nêu / còn thiếu của từng câu ✅ (kế hoạch Phase 4 của báo cáo)

**Vấn đề.** Trang kết quả chỉ có điểm và lời nhận xét của AI. Người dùng không biết câu trả lời của mình **thiếu ý nào**, nên không biết cần ôn gì cụ thể. Trong khi đó mỗi câu trong ngân hàng (C2) đã có sẵn danh sách ý chính, và `AnswerAssessor` đã dùng danh sách này để điều phối lượt hỏi.

**Cách làm (0 token, không đổi dữ liệu đã lưu):**

| File | Thay đổi |
|---|---|
| [`services/conversation/AnswerAssessor.ts`](../src/services/conversation/AnswerAssessor.ts) | Thêm `keyPointReport(input)` trả từng ý chính kèm `covered: true/false`. Dùng **chính hàm so khớp `keyPointHit`** của `assessAnswer` (alias, hoặc ≥ 50% từ khoá của nhãn; từ có sẵn trong câu hỏi không được tính theo H1), nên kết quả không thể lệch với lúc phỏng vấn. |
| [`repositories/interview.repository.ts`](../src/repositories/interview.repository.ts) | `findById`: **chỉ khi phiên COMPLETED** mới gắn `keyPointReview: { covered, missing }` (nhãn en/vi) cho từng câu qua hàm `buildKeyPointReview`. Câu kết (CLOSING) và câu không có ý chính → `null`. Không trả alias, trọng số. |
| `repositories/interfaces/IInterviewRepository.ts`, client `InterviewRoom/types.ts` | Thêm trường `keyPointReview` vào kiểu câu hỏi. |
| Client [`InterviewResult/components/FeedbackList.tsx`](../client/src/features/InterviewResult/components/FeedbackList.tsx) | Dưới nhận xét của AI có khối "Ý chính: đã nêu x/y": ✓ ý đã nêu, ○ ý còn thiếu (có chữ ẩn "Còn thiếu:" cho trình đọc màn hình). Ghi rõ đây là đối chiếu tự động theo từ khoá, chỉ để gợi ý ôn tập; điểm chính thức là điểm AI chấm. |
| Tài liệu | `openapi.yaml` (GET `/interviews/{id}`), sơ đồ luồng "Chấm điểm & xem kết quả" (bước "Ý chính đạt / thiếu"). |

**Vì sao tính lúc đọc mà không lưu vào DB:** không phải migrate phiên cũ (phiên đã chấm từ trước cũng có ngay), và quy tắc so khớp chỉ có một nơi. Đổi lại, khi sửa `AnswerAssessor` thì kết quả phiên cũ cũng đổi theo. Điều này chấp nhận được vì đây là gợi ý ôn tập, không phải điểm.

**Vì sao chỉ khi COMPLETED:** ý chính chính là đáp án gợi ý. Nếu trả về khi phiên đang làm, người dùng mở DevTools là chép được vào câu trả lời. Sau khi chấm xong thì việc biết mình thiếu ý nào là mục đích luyện tập. Câu đã hỏi không bị hỏi lại trong 7 ngày (recency), nên lộ đáp án sau buổi không giúp gì cho buổi kế tiếp gần đó.

**Test:**
- Mới [`tests/interview/key-point-review.integration.test.ts`](../tests/interview/key-point-review.integration.test.ts) (3 test):
  - Phiên COMPLETED trả đúng ý đã nêu / còn thiếu; câu không có ý chính và câu kết → `null`; JSON không có alias, không có `expectedKeyPoints`.
  - Phiên IN_PROGRESS không có `keyPointReview` và không lộ nhãn ý chính.
  - `keyPointReport` cho ra ý còn thiếu đúng bằng `missingKeyPoints` của `assessAnswer`; alias đã có trong câu hỏi không được tính.
- Client mới [`FeedbackList.test.tsx`](../client/src/features/InterviewResult/components/FeedbackList.test.tsx) (2 test): hiện "đã nêu 1/3" và từng ý theo ngôn ngữ; không có `keyPointReview` thì không hiện khối này.

**Kiểm chứng:** backend 862/864 (`google-identity` #3 có sẵn; `quota-rate-limit` flaky khi chạy song song, chạy riêng 24/24), client 179/179 (test đăng ký từng quá 5 giây khi máy bận, chạy lại pass), `tsc` + `eslint` sạch.

**Hội đồng có thể hỏi:**
- *"Máy so từ khoá có thể sai, vậy có làm người dùng hiểu nhầm không?"* → Có thể sai (diễn đạt bằng từ khác thì không khớp). Vì vậy giao diện ghi rõ đây là gợi ý ôn tập, và điểm chính thức vẫn là điểm AI chấm theo ngữ nghĩa ngay phía trên. Bộ đánh giá C3 cho thấy điểm AI ổn định; còn đây chỉ là danh sách ý để ôn.
- *"Sao không để AI liệt kê ý thiếu?"* → Sẽ tốn thêm token ở mỗi lần chấm và phải kiểm tra thêm một trường AI tự sinh. Ý chính trong ngân hàng đã được người duyệt (C2), nên đối chiếu với danh sách có sẵn vừa rẻ vừa truy vết được.

### 4.5. Chụp yêu cầu JD vào phiên lúc tạo phiên ✅

**Vấn đề.** Xoá JD sẽ cascade xoá FitAssessment. Lúc chấm điểm, `loadEvaluationContext` đi theo đường `phiên → fitAssessmentId → FitAssessment → JobRequirementProfile` nên trả `undefined`. Phiên vẫn được chấm nhưng như phiên thủ công, mất mục "Theo yêu cầu JD" mà người dùng không được báo. Sửa JD sau khi tạo phiên còn tệ hơn: phiên bị chấm theo JD **mới**, không phải JD đã dùng để sinh câu hỏi.

**Cách sửa:**

| File | Thay đổi |
|---|---|
| [`domain/interview/types.ts`](../src/domain/interview/types.ts), [`models/interview-session.model.ts`](../src/models/interview-session.model.ts) | `setupData.jdSnapshot = { jobTitle, seniority, mustHaveSkills, capturedAt }` (subdocument, giới hạn độ dài 120 / 40 / 80 ký tự mỗi kỹ năng). |
| [`services/interview/InterviewService.ts`](../src/services/interview/InterviewService.ts) | `assertFitAssessmentAcknowledged` đọc thêm `seniority`, `mustHaveSkills` của JD (cùng một lần truy vấn đã có để lấy chức danh). Hàm mới `toJdSnapshot`: `minimizeText`, cắt độ dài như `sanitizeEvaluationContext`, tối đa 15 kỹ năng, **bỏ hẳn mục bị che** (dòng có thông tin liên hệ). Tra cứu lỗi thì không chặn việc tạo phiên (giữ hành vi cũ). |
| [`services/interview/InterviewOperationProcessor.ts`](../src/services/interview/InterviewOperationProcessor.ts) | `loadEvaluationContext` ưu tiên `jdSnapshot`. Phiên cũ (tạo trước 4.5) chưa có bản chụp thì tra JD sống như trước. |
| Tài liệu | `data_model.md`, sơ đồ luồng "Chuẩn bị & tạo phiên" và "Chấm điểm & xem kết quả". |

**Vì sao chụp lại mà không chặn xoá JD:** người dùng có quyền xoá dữ liệu của mình (M3, chính sách riêng tư), nên không thể bắt họ giữ JD chỉ vì còn phiên cũ. Bản chụp chỉ gồm chức danh, cấp độ, tên kỹ năng: không có dữ liệu cá nhân và không phải toàn văn JD. Muốn luyện theo JD khác thì tạo phiên mới; phiên cũ không bị sửa để kết quả luôn truy vết về đúng JD đã dùng.

**Giới hạn còn lại:** bản chụp chỉ phục vụ **chấm điểm**. Bước **sinh câu hỏi** (worker, ngay sau khi tạo phiên) vẫn đọc JD + CV sống qua FitAssessment. Nếu xoá JD trong vài giây giữa lúc tạo phiên và lúc worker chạy thì phiên sinh câu theo luồng thủ công. Khoảng thời gian này rất ngắn nên chưa xử lý trong đợt này.

**Test:** mới [`tests/interview/jd-snapshot.integration.test.ts`](../tests/interview/jd-snapshot.integration.test.ts) (5 test):
- Tạo phiên → bản chụp đúng chức danh, cấp độ, cắt còn 15 kỹ năng.
- Xoá JD + FitAssessment sau khi tạo phiên → ngữ cảnh chấm vẫn đúng như lúc tạo.
- Sửa JD sau khi tạo phiên → bản chụp không đổi.
- Phiên cũ không có bản chụp vẫn tra JD sống; JD đã xoá → không có ngữ cảnh (đúng hành vi cũ).
- `toJdSnapshot` cắt độ dài, bỏ mục rỗng / không phải chuỗi / bị che.

Test cổng Fit `fit-gate.unit.test.ts` vẫn pass nguyên trạng.

**Kiểm chứng:** 41 file test interview / fit / selection / taxonomy / project-map: 352/352 pass; `tsc` sạch.

**Hội đồng có thể hỏi:**
- *"Đổi JD giữa chừng thì sao?"* → Phiên đã tạo luôn chấm theo bản chụp JD lúc tạo. Đổi JD nghĩa là tạo phiên mới; hai phiên có hai bản chụp riêng, nên so sánh kết quả vẫn biết mỗi phiên theo JD nào.
- *"Lưu thêm bản chụp có trái chính sách giảm thiểu dữ liệu không?"* → Không. Chỉ lưu vài trường mô tả vị trí (không có tên công ty, không có thông tin liên hệ: dòng có thông tin liên hệ bị bỏ). Bản chụp nằm trong phiên nên bị xoá cùng phiên (retention, M3 xoá tài khoản).

### 4.4. "Luyện chủ đề này": từ kết quả sang phiên luyện tập ✅

**Vấn đề.** Trang kết quả có lộ trình học do AI viết (chữ tự do) nhưng không có hành động nào đi kèm: người dùng đọc xong phải tự vào /setup và chọn lại từ đầu. Sản phẩm dừng ở mức "báo cáo", chưa thành "vòng luyện tập".

**Luồng mới:**

```
Trang kết quả (phiên COMPLETED) → PracticeTopics → GET /interviews/:id/practice-topics
  → computePracticeTopics: câu có điểm, lấy từ ngân hàng (bankItemId), không phải câu kết
      → kỹ năng của câu trong kho (skillIds) → điểm TB theo kỹ năng → < 6 là yếu, yếu nhất trước, tối đa 3
      → mỗi chủ đề: đếm câu PUBLISHED dùng được (bỏ DISCOVERY / MCQ)
          ≥ 3 → nút "Luyện chủ đề này"
          < 3 → chủ đề gần trong taxonomy (cha, anh em, con, liên quan) đang ACTIVE và đủ câu (tối đa 2)
Bấm nút → POST /interviews { cấu hình phiên cũ, focusSkillIds: [kỹ năng] }
  → InterviewService: kiểm lại ≥ 3 câu (không đủ → 409 FOCUS_TOPIC_TOO_FEW_QUESTIONS) → lưu setupData.focusSkillIds
  → vào phòng phỏng vấn mới (hội thoại) → sinh kế hoạch (selectForSession) và mỗi lượt (AdaptiveQuestionPicker)
      dùng loadFocusAwareCandidates: câu chủ đề đứng trước; thiếu thì nối câu của bộ lọc thường
```

**File thay đổi:**

| File | Thay đổi |
|---|---|
| [`services/interview/practice-topics.ts`](../src/services/interview/practice-topics.ts) (mới) | `computePracticeTopics` + `nearbyTopics` như luồng trên. 0 token, chỉ đọc. |
| [`services/selection/focus-topic.ts`](../src/services/selection/focus-topic.ts) (mới) | `loadFocusAwareCandidates` (câu chủ đề trước, đủ thì chỉ dùng chúng, thiếu thì nối câu thường, bỏ trùng và câu đã hỏi), `countFocusQuestions`. Không có `focusSkillIds` → đúng một truy vấn như cũ. |
| [`QuestionSelectionService.ts`](../src/services/selection/QuestionSelectionService.ts), [`AdaptiveQuestionPicker.ts`](../src/services/selection/AdaptiveQuestionPicker.ts) | Nhánh thủ công thay `findPublishedCandidates(baseFilter)` bằng `loadFocusAwareCandidates`. Nhánh JD+CV không đổi. |
| [`domain/interview/types.ts`](../src/domain/interview/types.ts), [`constants.ts`](../src/domain/interview/constants.ts), [`models/interview-session.model.ts`](../src/models/interview-session.model.ts) | `setupData.focusSkillIds`; `MIN_FOCUS_TOPIC_QUESTIONS = 3`, `MAX_FOCUS_SKILLS = 3`, `WEAK_TOPIC_SCORE = 6`. |
| [`validators/interview.validator.ts`](../src/validators/interview.validator.ts), [`controllers/interview.controller.ts`](../src/controllers/interview.controller.ts), [`routes/interview.route.ts`](../src/routes/interview.route.ts), [`InterviewService.ts`](../src/services/interview/InterviewService.ts) | `focusSkillIds` (1–3 id, không trùng, không dùng chung với `fitAssessmentId`); kiểm đủ câu trước khi tạo phiên; route `GET /:id/practice-topics` (đúng chủ phiên). |
| Client [`InterviewResult/components/PracticeTopics.tsx`](../client/src/features/InterviewResult/components/PracticeTopics.tsx) (mới), `pages/InterviewResultPage.tsx`, `services/api/interviewApi.ts` | Mục "Luyện chủ đề yếu" giữa lộ trình học và nhận xét từng câu. Tải lỗi thì ẩn mục, không hỏng trang kết quả. |
| Tài liệu | `openapi.yaml`, sơ đồ luồng mới **"Luyện chủ đề yếu"** (`flows/interview/practice-weak-topics.ts`, 29 chức năng), README 5 thư mục. |

**Quyết định thiết kế:**
- **Chủ đề yếu tính từ kỹ năng gắn với câu trong kho, không từ lộ trình học AI viết:** lộ trình học là chữ tự do, không map chắc chắn về kỹ năng. Câu trong kho đã gắn `skillIds` khi biên soạn (C2), nên "câu điểm thấp → kỹ năng" truy vết được và 0 token. Câu AI sinh / câu mẫu từ CV không có `bankItemId` nên không tính.
- **Đếm câu ở mọi role / level:** câu đã gắn kỹ năng thì đúng chủ đề. Độ khó vẫn do bộ chọn câu điều chỉnh theo từng lượt như phiên thường.
- **Thiếu câu thì nối câu thường, không dừng phiên:** chủ đề có 3 câu mà phiên cần 4–5 câu chính. Nối thêm câu cùng vị trí / công nghệ thì phiên vẫn trọn vẹn, phần lớn câu vẫn thuộc chủ đề. Ngưỡng 3 câu chặn trường hợp phiên "luyện chủ đề" mà gần như không có câu nào thuộc chủ đề.
- **Luồng thủ công, không kèm FitAssessment:** phiên JD+CV chọn câu theo kế hoạch 5 giai đoạn bám JD; trộn thêm "chủ đề trọng tâm" sẽ phá kế hoạch đó. Phiên luyện chủ đề dùng lại vị trí / cấp độ / công nghệ của phiên cũ (mọi phiên đều có, validator bắt buộc).

**Test:**
- Mới [`tests/interview/practice-topics.integration.test.ts`](../tests/interview/practice-topics.integration.test.ts) (5 test):
  - Chủ đề yếu xếp đúng thứ tự; chỉ đếm câu PUBLISHED dùng được (bỏ MCQ, bỏ DRAFT); chủ đề thiếu câu → gợi ý anh em cùng cha có đủ câu, không gợi ý cha (0 câu).
  - Phiên chưa chấm → 409; người khác → 403; không có câu yếu → rỗng.
  - Tạo phiên: đủ câu → 201 lưu `focusSkillIds`; thiếu → 409; kèm Fit → 400; > 3 chủ đề → 400.
  - `loadFocusAwareCandidates`: không chủ đề → bộ lọc cũ (1 truy vấn); đủ → chỉ câu chủ đề; thiếu → câu chủ đề trước, nối câu thường, bỏ trùng / câu đã hỏi, MCQ không tính là dùng được.
- Client mới [`PracticeTopics.test.tsx`](../client/src/features/InterviewResult/components/PracticeTopics.test.tsx) (4 test): bấm luyện → gọi tạo phiên với `focusSkillIds` → chuyển vào phòng mới; thiếu câu → nút chủ đề gần; API lỗi → ẩn; tạo phiên lỗi → hiện lỗi, ở lại trang.

**Kiểm chứng:** backend 873/874 (chỉ `google-identity` #3 có sẵn), client 183/183, `tsc` + `eslint` sạch.

**Bài học khi viết test:** lần đầu test 4.4 pass khi chạy riêng nhưng fail khi chạy cả suite (E11000 trùng `code: null`). Nguyên nhân: `QuestionBankItem` có unique index trên `code`, và index được tạo bất đồng bộ. Chạy riêng thì index chưa kịp tạo nên dữ liệu thiếu `code` lọt qua; chạy cùng suite (máy bận hơn) thì index đã có. Đã cấp `code` riêng cho mỗi câu và gọi `Model.init()` trong `beforeAll` để chạy riêng cũng có index thật.

**Giới hạn:** biểu đồ so điểm chủ đề giữa các lần luyện đã làm ở mục 4.4b bên dưới. Chưa đo tiêu chí "≥ 3/5 người dùng thử bấm 'Luyện chủ đề này'" vì chưa có buổi thử với người dùng thật.

**Hội đồng có thể hỏi:**
- *"Nếu kho chỉ có 3 câu cho chủ đề, luyện lần hai có bị lặp không?"* → Bộ chọn câu vẫn trừ điểm câu đã hỏi gần đây (recency). Hết câu mới thì dùng câu thường cùng vị trí. Muốn luyện sâu hơn thì cần bổ sung câu vào ngân hàng; giao diện báo rõ số câu hiện có.
- *"Vì sao không cho AI sinh câu theo chủ đề yếu?"* → Có thể làm, nhưng tốn token cho mỗi phiên luyện và câu không qua người duyệt. Ngân hàng câu đã duyệt (C2) cộng với gợi ý chủ đề gần là đủ cho phạm vi đồ án; AI vẫn là tầng dự phòng cuối khi kho cạn.

### 4.4b. Biểu đồ so điểm chủ đề giữa các lần luyện ✅

**Vấn đề.** Mục "Output" của luồng 4.4 trong báo cáo ghi "analytics so điểm skill đó giữa hai lần", nhưng sau khi làm 4.4 người dùng vẫn chưa thấy được việc luyện có giúp tiến bộ hay không.

**Luồng:**

```
Trang kết quả của phiên có setupData.focusSkillIds → TopicProgressChart → GET /interviews/:id/topic-progress
  → computeTopicProgress: câu trong kho gắn các kỹ năng trọng tâm
      → các phiên COMPLETED của chính người dùng, tạo không muộn hơn phiên này (tối đa 50 phiên gần nhất)
      → câu có điểm thuộc các câu kho đó → điểm TB theo (kỹ năng, phiên)
      → mỗi kỹ năng: 5 lần gần nhất theo thời gian (luôn gồm phiên này), delta = lần này − lần gần nhất trước đó
  → mỗi chủ đề: số lớn "6.5/10", "▲ +3.0 so với lần trước" (lần đầu: "chưa có lần trước để so"), biểu đồ cột
```

**File:**

| File | Thay đổi |
|---|---|
| [`services/interview/topic-progress.ts`](../src/services/interview/topic-progress.ts) (mới) | `computeTopicProgress`. Cùng quy tắc "câu trong kho → kỹ năng" với `practice-topics.ts`, nên điểm khớp với mục "Luyện chủ đề yếu". 0 token, chỉ đọc. |
| [`routes/interview.route.ts`](../src/routes/interview.route.ts), [`controllers/interview.controller.ts`](../src/controllers/interview.controller.ts) | `GET /:id/topic-progress` (đúng chủ phiên). Phiên chưa chấm → 409 `TOPIC_PROGRESS_NOT_READY`; phiên không phải luyện chủ đề → `topics: []`. |
| Client [`InterviewResult/components/TopicProgressChart.tsx`](../client/src/features/InterviewResult/components/TopicProgressChart.tsx) (mới), `pages/InterviewResultPage.tsx`, `services/api/interviewApi.ts`, `InterviewRoom/types.ts` | Mục "Tiến bộ theo chủ đề", chỉ hiện ở phiên luyện chủ đề. Tải lỗi thì ẩn mục. |
| Tài liệu | `openapi.yaml`, sơ đồ luồng "Luyện chủ đề yếu" (thêm nhánh biểu đồ), README. |

**Cách vẽ (theo quy tắc trực quan hoá dữ liệu):**
- **Dạng biểu đồ:** cột theo từng lần (≤ 5 điểm rời rạc, mỗi lần là một phiên). Kèm một **số nổi bật** (điểm lần này + mức tăng / giảm), vì câu hỏi chính của người dùng là "lần này có khá hơn không".
- **Màu:** chỉ một chuỗi số liệu nên một màu (`forest-500` #2F855C). Đã chạy bộ kiểm màu: đạt dải độ sáng, độ bão hoà, tương phản ≥ 3:1 trên nền trắng. Không có chú thích vì tiêu đề đã ghi tên chủ đề. Chữ và số dùng màu chữ của giao diện, không dùng màu của cột.
- **Nét vẽ:** đầu cột bo 4px, nằm trên trục; trục Y cố định 0–10 để các chủ đề so được với nhau; lưới ngang mờ; chỉ ghi số trên cột "Lần này" (không ghi số trên mọi cột).
- **Tương tác và truy cập:**
  - Rê chuột xem ngày, điểm, số câu, và cho biết đó có phải phiên luyện chủ đề không.
  - Tăng / giảm hiển thị bằng mũi tên ▲▼ kèm chữ, không chỉ bằng màu.
  - Có bảng dữ liệu ẩn cho trình đọc màn hình (biểu đồ được đánh dấu `aria-hidden`).
- **Ngày dạng `dd/MM` tự định dạng:** `Intl` cho vi-VN ra `01/11` hoặc `01-11` tuỳ môi trường.

**Quyết định:**
- **Tính cả phiên thường, không chỉ phiên luyện chủ đề:** "lần trước" thường là phiên thường. Đó chính là phiên phát hiện chủ đề yếu, nên phải là mốc so sánh. Tooltip ghi rõ lần nào là phiên luyện chủ đề.
- **Chỉ tính phiên tạo không muộn hơn phiên đang xem:** mở lại kết quả của lần luyện thứ 2 thì vẫn thấy đúng "lần 1 → lần 2", không lẫn lần 3.
- **Không phải điểm tổng của phiên:** chỉ trung bình các câu thuộc chủ đề, nên không bị ảnh hưởng bởi các câu khác trong buổi.

**Test:**
- Thêm 3 test vào [`tests/interview/practice-topics.integration.test.ts`](../tests/interview/practice-topics.integration.test.ts) (8 test tổng):
  - Điểm theo từng lần, đúng thứ tự thời gian, delta đúng; bỏ phiên không có câu của chủ đề và phiên tạo sau phiên đang xem.
  - Lần đầu → delta null; giữ đúng 5 lần gần nhất; phiên không phải luyện chủ đề → rỗng; chưa chấm → 409.
  - Không lẫn phiên của người khác; người khác xem → 403.
- Client mới [`TopicProgressChart.test.tsx`](../client/src/features/InterviewResult/components/TopicProgressChart.test.tsx) (3 test): số nổi bật, mũi tên tăng / giảm, bảng dữ liệu, lần đầu, ẩn khi không có số liệu / API lỗi.

**Lưu ý kiểm chứng:**
- Backend 876/877 (chỉ `google-identity` #3 có sẵn), `tsc` + `eslint` sạch. Client 186/186 ở lần chạy toàn bộ thứ ba. Hai lần trước mỗi lần có 1–2 test khác nhau (đổi mật khẩu, phòng hội thoại) vượt timeout 5 giây khi máy bận; chạy riêng đều pass. Các test này nhạy thời gian từ trước, không liên quan thay đổi này.
- Chưa xem biểu đồ trên trình duyệt thật: test chạy trong jsdom nên chỉ kiểm được số nổi bật và bảng, không kiểm được hình vẽ.

**Hội đồng có thể hỏi:**
- *"Hai lần luyện với câu khác nhau thì so điểm có công bằng không?"* → Không hoàn toàn: độ khó các câu có thể khác nhau. Biểu đồ cho biết xu hướng, không phải phép đo chính xác. Vì vậy nó ghi số câu mỗi lần, và bộ chọn câu đã điều chỉnh độ khó theo câu trả lời nên các lần luyện có độ khó gần nhau.
