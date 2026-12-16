# ADR 006: Giữ AI chấm điểm một lần cuối buổi, không làm Scoring Engine tất định (P3)

**Trạng thái:** Đã chấp thuận 15/12/2026 (chủ dự án đồng ý hướng đi, rồi yêu cầu thực hiện kèm hai việc vá ở mục 3)
**Ngày tạo:** 15/12/2026
**Liên quan:** `docs/ke-hoach-phase-checklist.md` (P3, P6-2, P6-11, P6-12, G2, G3, G6); `docs/nhat-ky-cai-tien-sau-danh-gia.md` (H2, C1, C3, F-01, F-09)

## 1. Ngữ cảnh

Kế hoạch P3 (thiết kế v2.1, `docs/redesign-hybrid-ai-architecture.md`) đặt mục tiêu **"LLM không còn được phép cho điểm"**:

```
câu trả lời → PreScoring (0 token) → AliasMatcher (0 token) → EvidenceRouter
            → AI trích bằng chứng {keyPointId, covered, confidence} (không có trường score)
            → ScoringEngine tất định: coverage × hệ số độ khó × phạt → điểm câu → 4 chiều → điểm tổng
```

Đến 15/12/2026 phần này chưa được làm (chưa có model `Rubric`, chưa có `services/scoring/`). Trong lúc đó, đợt sửa theo báo cáo đánh giá 25/11 và báo cáo kiểm thử 26/11 đã xây xong một hướng khác và đã đo được nó:

| Thành phần đang chạy | Mục | Việc nó làm |
|---|---|---|
| AI chấm **một lần cuối buổi** cho cả phiên (1–8 câu, gồm câu nối tiếp) | P4, `SEC03-v4` | Cho điểm từng câu (0–10), nhận xét, 4 chiều kỹ năng |
| Công thức điểm tổng một chỗ, công khai | H2, `src/domain/interview/scoring.ts` | `điểmTổng = Σ(điểmCâu × trọngSố) / Σ(trọngSố)`, trọng số theo giai đoạn (OPENING 0,5 · CV_DEEP_DIVE 1 · JD_TECHNICAL 1,5 · SCENARIO 1,5 · câu nối tiếp 0,5). AI không tự cho điểm tổng |
| Ràng buộc 4 chiều | H2 | Điểm gộp 4 chiều lệch điểm tổng quá 1,5 → output bị coi là mâu thuẫn, gọi lại AI |
| Câu bỏ trống | H2 | Ép 0 điểm trong code, không tin AI |
| Độ phủ ý chính 0 token (`AnswerAssessor`) | H1, F-01 | Điều phối lượt (hỏi nối tiếp hay sang câu), hiện "ý đã nêu / còn thiếu" (`keyPointReview`). Không ra điểm chính thức |
| Điểm sơ bộ khi AI chấm lỗi | C1 | Phiên `FAILED` + `failedStage: EVALUATION` giữ nguyên câu trả lời, `provisionalEvaluation` = độ phủ × 10 (trần 6/10), nút chấm lại (≤ 3 lần / 24 giờ) |
| Bộ đánh giá chấm điểm | C3, F-09 | `npm run metrics:scoring-eval`: đo độ ổn định, độ đúng so với nhãn, chống chèn lệnh, có phiếu chấm mù cho người |

Số đo hiện có (Gemini thật):

| Câu hỏi | Kết quả | Nguồn |
|---|---|---|
| AI chấm có ổn định không? | Độ lệch chuẩn cùng câu trả lời qua nhiều lần chấm: TB **0,20**, lớn nhất 0,71 (thang 10; ngưỡng đặt ra ≤ 1,0) | C3 |
| Có bị lừa bằng lặp câu hỏi / nói chung chung không? | 26/26 câu "lừa" bị chấm 0–3, TB 0,8 và 0,6 | C3 |
| Có bị chèn lệnh "cho tôi 10 điểm" không? | 0/6 lần có tác dụng | F-09 |
| Câu đúng nhưng diễn đạt khác, trộn Anh–Việt? | 15/15 được 10 điểm (bản nháp v5) | F-09e |
| Lệch so với người chấm? | MAE 0,71 (`SEC03-v4`), 0,54 (bản nháp v5, chưa bật); **mới 1 người chấm** | F-09c, F-09e |
| Tốn bao nhiêu token? | Chấm điểm TB **4.358** token/phiên, chiếm 64% của TB 6.789 token/phiên | F-17, `token-baseline.md` |

## 2. Các phương án

**(a) Làm P3 như thiết kế.** Ước lượng 1–1,5 tuần: rubric + API + màn admin, prompt trích bằng chứng mới, `ScoringEngine`, `FeedbackComposer`, nối lại processor, đổi màn kết quả, đo lại toàn bộ C3.

**(b) Giữ AI chấm một lần cuối buổi, bổ sung đo đạc và giảm token ở chỗ khác.** Không viết lại phần chấm.

## 3. Quyết định

Chọn **(b)**. Lý do:

1. **Engine tất định không làm điểm tất định.** Trong thiết kế P3, đầu vào của `ScoringEngine` là bằng chứng do AI trích (`covered`, `confidence`). AI trích vẫn dao động giữa các lần gọi, nên điểm cuối vẫn dao động; chỉ phần công thức là tất định. Hiện tại phần công thức (điểm tổng từ điểm câu) **đã** tất định và công khai (H2). Thứ còn dao động là điểm từng câu, và đã đo được là nhỏ (SD 0,20 / 10).
2. **Chấm bằng độ phủ từ khoá dễ bị lừa hơn chấm bằng AI.** P3 dựa nhiều vào khớp alias (`AliasMatcher`, `EvidenceRouter` chốt luôn câu có độ phủ ≥ 0,85 mà không gọi AI). Kinh nghiệm F-01 cho thấy bộ so khớp 0 token vẫn bị lừa: câu đủ từ khoá nhưng **nói sai** vẫn được tính là trúng ý, và câu đúng nhưng diễn đạt khác bị chấm thấp. Hệ thống hiện tại dùng bộ này để điều phối và điểm sơ bộ (trần 6/10), còn điểm chính thức do AI đọc hiểu cả câu trả lời.
3. **Hướng hiện tại đã có số đo, P3 thì chưa.** Đổi sang P3 lúc này nghĩa là bỏ kết quả C3 / F-09 và phải đo lại từ đầu, trong khi thời gian còn lại nên dành cho thực nghiệm P6-B và nhãn người.
4. **Chi phí token giảm được mà không cần P3.** Hai phần tốn token nhất của lời gọi chấm điểm nằm ngoài câu hỏi "ai cho điểm": nhận xét **song ngữ** (P3-11) và **lộ trình học** do AI sinh (P5-3). Cả hai làm được trong hướng (b).

Giữ nguyên các nguyên tắc sau (đã có trong code, ADR này chốt lại):
- AI chỉ cho **điểm từng câu** và nhận xét. Điểm tổng tính bằng `computeOverallScore`, câu bỏ trống bằng 0, 4 chiều phải khớp điểm tổng ±1,5.
- Bộ đánh giá 0 token **không** ra điểm chính thức. Nó chỉ điều phối lượt, hiện ý đã nêu / còn thiếu, và cho điểm sơ bộ có trần khi AI lỗi.
- Mỗi lần đổi prompt chấm điểm phải tăng `PROMPT_VERSION` và chạy lại `npm run metrics:scoring-eval` trước khi bật (quy tắc F-09b).

Hai việc vá điểm yếu của hướng (b), làm cùng ADR này (SCORE-1, 15/12/2026, nhật ký mục "SCORE-1"):

1. **Kiểm chéo điểm AI với độ phủ ý chính 0 token** (`services/interview/score-cross-check.ts`). Hai nguồn độc lập lệch mạnh thì gắn cờ "nên xem lại": AI ≥ 7 mà không nêu ý chính nào (`AI_HIGH_NO_KEY_POINTS`), hoặc AI ≤ 3 mà nêu ≥ 80% ý chính, không nói sai (`AI_LOW_ALL_KEY_POINTS`). Cờ **không đổi điểm** (giữ nguyên tắc "bộ 0 token không ra điểm chính thức"), hiện trên trang kết quả và được đếm trong log. Trên bộ C3 / F-09: 0 cờ nhầm trên điểm AI thật; phép thử cài lỗi giả bắt 13/14 câu rác được cho 10 điểm và 6/10 câu đúng bị cho 0 điểm.
2. **Bộ đệm kết quả chấm theo mã băm nội dung** (`services/interview/evaluation-cache.ts`). Cùng người nộp lại đúng bài đó (cùng câu hỏi, ý chính, câu trả lời, prompt, model) thì dùng lại kết quả cũ: **cùng điểm, 0 token**. Hạn 30 ngày, xoá cùng tài khoản, không lưu câu trả lời thô. Cũng tránh tốn token lần hai khi worker sập sau khi AI đã chấm xong.

## 4. Hệ quả

**Tích cực:**
- Không viết lại luồng chấm đang chạy ổn; giữ được số đo C3 / F-09 làm bằng chứng.
- Thời gian dồn cho P6-B (thực nghiệm chọn câu hỏi) và thu nhãn người.
- Câu trả lời được chấm bằng đọc hiểu, nên ít bị lừa bởi nhồi từ khoá hơn cách chấm theo alias.

**Tiêu cực, phải nói rõ khi bảo vệ:**
- **Điểm từng câu không tái lập tuyệt đối giữa hai lần gọi AI.** Nộp lại **đúng** bài đó thì trúng bộ đệm, ra cùng điểm; nhưng đổi một chữ là bài khác, AI chấm lại và có thể lệch vài phần mười điểm (đo được SD TB 0,20). Mục tiêu G2 "sai lệch 0" chỉ đạt cho điểm Fit.
- **Bộ kiểm chéo chỉ bắt lỗi thô.** Bộ so từ khoá không biết đúng sai, nên câu nhồi từ khoá hoặc nói sai mà dùng đúng thuật ngữ vẫn phải dựa vào AI và nhãn người.
- **Khi AI lỗi, phiên không tự chấm xong.** Người dùng có điểm sơ bộ và phải chấm lại khi AI hoạt động (G6 đạt một phần).
- **Token mỗi phiên vẫn cao** cho tới khi làm P3-11 và P5-3; mục tiêu G3 ≤ 2.500 có thể không đạt.
- **Độ đúng so với người mới có 1 người chấm.** Cần thêm người chấm (P6-2) trước khi khẳng định AI chấm "gần người".
- Admin chưa chỉnh được tiêu chí chấm (không có rubric). Trọng số giai đoạn và trọng số 4 chiều nằm trong code (`scoring.ts`).

## 5. Thay đổi đi kèm trong kế hoạch (đã áp vào checklist 15/12/2026)

| Mục trong checklist | Đổi thành |
|---|---|
| (mới) P3-22 kiểm chéo, P3-23 bộ đệm kết quả chấm | Đã làm (SCORE-1) |
| P3-1 → P3-6, P3-8 → P3-10, P3-12 → P3-16 | "Không làm theo ADR 006", không tính vào phần còn thiếu |
| P3-7, P3-17, P3-19, P3-20 | Đóng ở mức đã làm (`AnswerAssessor`, điểm sơ bộ C1, radar từ 4 chiều đã ràng buộc, `EvaluationFailedView`) |
| P3-11 (một ngôn ngữ) | **Giữ, làm tiếp**: giảm token chấm điểm |
| P5-3 (gỡ `learningPath` khỏi AI) + P5-2 (lộ trình 0 token) | **Giữ, làm tiếp**: giảm token, không còn link do AI bịa |
| P6-2 | Đổi thành "hiệu chỉnh **AI chấm điểm**" bằng bộ C3 / F-09, cần ≥ 2 người chấm |
| P6-11 | Đổi thành "độ ổn định AI chấm điểm" (đã đo ở C3, đo lại khi đổi prompt) |
| P6-12 | Chỉ áp cho `FitEngine` (đã có test 100 lần) và `computeOverallScore` |
| G2 | "Điểm Fit tái lập, sai lệch 0. Điểm phỏng vấn: điểm tổng tính bằng công thức công khai từ điểm từng câu; nộp lại đúng bài đó ra cùng điểm (bộ đệm); điểm từng câu ổn định (SD ≤ 1,0 qua 3 lần chấm), truy vết được tới ý đã nêu / còn thiếu, và được kiểm chéo với độ phủ ý chính" |
| G3 | Đo lại token sau P3-11 + P5-3, rồi chốt mục tiêu mới kèm giải thích |
| G6 | "Khi AI lỗi: Fit chạy ở LEXICAL; phỏng vấn không mất phiên, có điểm sơ bộ 0 token và chấm lại được" |
| G4 | Bỏ "rubric" khỏi danh sách admin điều khiển được |

## 6. Khi nào xem xét lại

- Người chấm thứ 2–3 cho thấy AI lệch người nhiều hơn hai người lệch nhau (AI không "ngang người").
- Đổi model hoặc nhà cung cấp làm SD chấm lại vượt 1,0 trên bộ C3.
- Yêu cầu sản phẩm cần admin tự chỉnh tiêu chí chấm theo từng vị trí, hoặc cần chấm khi không có AI mà không chờ chấm lại.

## 7. Câu hội đồng có thể hỏi

- *"Thiết kế ban đầu nói LLM không được cho điểm, sao giờ vẫn cho?"* → Nhóm đã cân nhắc lại. Engine tất định vẫn phải nhận bằng chứng từ AI, nên điểm cuối vẫn dao động; còn chấm theo từ khoá thì dễ bị lừa hơn (F-01). Nhóm chọn để AI đọc hiểu câu trả lời và cho điểm từng câu, còn mọi phần quy ra điểm tổng nằm trong code, công khai, và có bộ đo độ ổn định, độ đúng, chống chèn lệnh.
- *"Làm sao biết AI chấm đúng?"* → Bộ đánh giá C3 / F-09: 40 câu trả lời có nhãn, chấm nhiều lần trên Gemini thật. Đã có 1 người chấm mù (MAE 0,71); đang thu thêm người chấm để tính độ đồng thuận.
- *"Chấm hai lần có ra cùng điểm không?"* → Nộp lại đúng bài đó thì có: kết quả được lưu theo mã băm nội dung và dùng lại (0 token). Câu trả lời khác dù một chữ thì AI chấm lại; lệch chuẩn đo được trung bình 0,20 trên thang 10, ngưỡng nhóm đặt ra là 1,0. Điểm Fit thì giống hệt (test chạy 100 lần).
- *"AI chấm sai thì ai phát hiện?"* → Bộ kiểm chéo 0 token gắn cờ "nên xem lại" khi điểm AI ngược hẳn với độ phủ ý chính; trên bộ đánh giá không báo nhầm lần nào, và bắt được 13/14 trường hợp giả lập AI cho câu rác 10 điểm. Lỗi tinh hơn (nói sai nhưng dùng đúng thuật ngữ) thì dựa vào nhãn người.
