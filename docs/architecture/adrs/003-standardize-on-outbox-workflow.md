# ADR 003: Standardize on the Outbox Workflow for Generate/Submit/Progress

**Trạng thái:** Đã chấp thuận (Accepted)
**Ngày tạo:** 12/10/2026

## 1. Ngữ cảnh (Context)
`InterviewController` hiện có **hai luồng xử lý song song** cho ba hành động cốt lõi của một phiên phỏng vấn — sinh câu hỏi (`generate`), nộp bài (`submit`), lưu tiến trình (`progress`):

1. **`InterviewService` + `InterviewContext` (State pattern, ADR 002) + `AgendaJobScheduler`** — luồng cũ. Khi không ở môi trường `test`, nó cũng đẩy việc gọi AI ra một job Agenda chạy nền, nhưng không có `OperationRecord`/idempotency key, không có outbox event.
2. **`InterviewWorkflowService` + Outbox pattern (`OperationRecordModel`, `OutboxEventModel`) + `InterviewOperationProcessor`** — luồng mới, có idempotency fingerprint, optimistic locking qua `expectedVersion`, lease + retry + exponential backoff an toàn khi worker restart.

`InterviewController` chọn luồng nào tại runtime dựa trên dữ liệu request của client, **không phải một feature flag tường minh**:
- `generate`: dùng `workflowService` nếu có header `Idempotency-Key`, ngược lại dùng `interviewService`.
- `submit`: dùng `workflowService` nếu có cả `Idempotency-Key` và `expectedVersion` trong body, ngược lại dùng `interviewService`.
- `progress`: dùng `workflowService` nếu có `expectedVersion`, ngược lại dùng `interviewService`.

Hai luồng dùng hai schema validate output AI khác nhau (`prompt-security.ts` cho luồng cũ, `output-validation.ts` cho luồng Outbox), nhân đôi bề mặt cần bảo trì và cần đồng bộ (ví dụ cả hai đều hardcode "5 câu hỏi" độc lập — xem P0-4). Việc có hai luồng cũng khiến không ai chắc luồng nào là "nguồn sự thật" khi viết tính năng mới ở P2–P4.

## 2. Quyết định (Decision)
Chuẩn hoá về **`InterviewWorkflowService` + Outbox pattern** làm luồng xử lý chính thức cho `generate`/`submit`/`progress`. Lý do:
- Outbox + `OperationRecord` cho idempotency đúng nghĩa (client retry an toàn), điều mà luồng Agenda cũ không có.
- Optimistic locking qua `expectedVersion` chặn ghi đè đồng thời — một rủi ro thật với autosave + nhiều tab.
- Worker có lease + retry + backoff, an toàn khi restart — đã được ghi nhận là production-grade ở phần "Nền tảng đã có sẵn" (P−1).

`InterviewService.generateQuestions` / `submitAnswers` / `saveProgress` được đánh `@deprecated` (đã thêm JSDoc tại `src/services/interview/InterviewService.ts`), **chưa gỡ**: FE hiện tại không gửi `Idempotency-Key`/`expectedVersion` ở mọi call site, gỡ ngay sẽ vỡ luồng `MANUAL` đang chạy. `InterviewController` giữ nguyên nhánh if/else dựa trên request shape cho tới khi FE được cập nhật để luôn gửi đủ header/field cần thiết — việc đó nằm ngoài phạm vi dọn nợ P0 này và cần một PR riêng, nhỏ, dễ review (đổi `interviewApi` để luôn gửi `Idempotency-Key` + `expectedVersion`), sau đó gỡ hẳn các method cũ trong `InterviewService` và driver `AgendaJobScheduler` nếu không còn nơi nào khác dùng.

Hai schema validate AI output (`prompt-security.ts` và `output-validation.ts`) **chưa hợp nhất** trong ADR này — đó là một thay đổi riêng, rủi ro hơn (đổi loại trả về dùng ở nhiều nơi), để lại cho một task P0 kế tiếp hoặc P2 khi làm lại toàn bộ pipeline sinh câu hỏi qua bank.

## 3. Hệ quả (Consequences)
**Tích cực:**
- Tính năng mới (P1 trở đi) chỉ cần nhắm vào `InterviewWorkflowService`/`InterviewOperationProcessor`; không cần cân nhắc đồng bộ hai luồng.
- `@deprecated` + comment trỏ về ADR này giúp người đọc code sau không nhầm `InterviewService` là luồng nên mở rộng.

**Tiêu cực / nợ còn lại:**
- Hai luồng vẫn cùng tồn tại trong runtime một thời gian nữa; vẫn phải bảo trì cả hai cho tới khi FE migrate xong.
- Hai schema validate AI output trùng lặp (`prompt-security.ts` vs `output-validation.ts`) chưa được hợp nhất — rủi ro lệch nhau (đã xảy ra với hằng số "5", xem P0-4) vẫn còn nếu ai sửa một bên mà quên bên kia.
- `AgendaJobScheduler` / `agenda` dependency chỉ còn được dùng bởi luồng deprecated; sẽ gỡ cùng lúc với `InterviewService`'s legacy methods.

## Cập nhật 25/11/2026: đã gỡ luồng cũ (M1)

- Client hiện tại luôn gửi `Idempotency-Key` cho `/generate`, `/submit` và luôn gửi `expectedVersion` cho `/progress` (`useAutosave` → `saveInterviewProgress`), nên **không request nào còn đi nhánh cũ**. (Tài liệu đọc code từng ghi nhầm rằng tự lưu nháp vẫn đi luồng cũ; điều kiện rẽ nhánh của `/progress` là `expectedVersion`, đúng như mục 1 ở trên.)
- Đã xoá: 3 nhánh rẽ trong `InterviewController`; `InterviewService.generateQuestions/submitAnswers/saveProgress/recordPublishedPromptVersion`; nhánh `{ interviewId, ownerId }` của hai job handler và `interviewJobData`; 7 hàm ghi của `IInterviewRepository` chỉ luồng cũ dùng; `terminalUpdate`; State pattern (ADR 002).
- Validator nay **bắt buộc** `Idempotency-Key` (`/generate`, `/submit`) và `expectedVersion` (`/progress`, `/submit`): thiếu thì 400, không còn lặng lẽ chạy luồng khác.
- Phiên bản prompt: luồng cũ ghi phiên bản **system prompt admin** đã publish (không phải prompt thật được dùng). Thay bằng `InterviewSession.aiPromptVersions` do `InterviewOperationProcessor` ghi: `evaluation = PROMPT_VERSION`, `generation` = phiên bản prompt cá nhân hoá / sinh câu nếu có gọi AI, `null` nếu lấy hết từ ngân hàng.
- Phát hiện khi gỡ: luồng Outbox **không trả lại quota phỏng vấn ngày** (`InterviewQuota`) khi worker sinh câu hỏi thất bại (chỉ trả `UserQuotaLedger`). Test cũ che lỗi này vì chạy qua luồng đồng bộ. Ghi ở `docs/nhat-ky-cai-tien-sau-danh-gia.md` (M1). **Đã sửa cùng ngày:** `InterviewOperationProcessor.handleProviderFailure` hoàn lượt (`REFUNDED`, `used − 1`) trong cùng transaction chuyển FAILED; test trong `quota-rate-limit.integration.test.ts`.