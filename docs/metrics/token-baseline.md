# Token baseline (P0-7)

**Mục đích:** chụp lại số token tiêu thụ thật (từ `ProviderUsageAttempt` cho luồng Outbox, từ `InterviewSession.metadata` cho luồng legacy) **trước khi** P0-1 (bớt log), P0-2 (model/temperature qua env) và P0-6 (hạ `maxOutputTokens` theo loại request) đi vào `main`. Không có bảng "trước" thì không thể chứng minh các thay đổi đó có thực sự giảm token hay không.

## Cách thu thập
1. Chạy 10 phiên phỏng vấn thật theo **cùng một kịch bản cố định** (cùng role/level/techStacks, cùng câu trả lời mẫu) để số liệu so sánh được với nhau giữa lần "trước" và "sau".
2. Chạy `npm run metrics:token-baseline` (script tại `src/scripts/token-baseline-report.ts`) — in ra bảng markdown lấy từ `ProviderUsageAttempt` (luồng `OUTBOX`, có idempotency key) và `InterviewSession.metadata` (luồng `LEGACY`).
3. Dán kết quả vào mục **Baseline (trước khi sửa)** dưới đây. Giữ nguyên bảng này khi mở PR cho P0-1/P0-2/P0-6.
4. Sau khi các PR đó merge, chạy lại đúng 10 kịch bản ở bước 1, dán kết quả vào mục **Sau khi sửa**.

## Baseline: 10 phiên chạy app thật (F-20 + F-17, 03/12/2026)

> **Đọc trước:** P0-1 / P0-2 / P0-6 đã nằm trong code từ trước khi đo, nên **không còn đo được bảng "trước khi sửa"** theo đúng mục đích ban đầu ở trên. Bảng dưới là baseline của code **hiện tại**; các thay đổi về prompt / model / `maxOutputTokens` sau này so với bảng này.

**Cách chạy:**
- Script `e2e-insights/run-f20-gemini.mjs`, Chrome không giao diện, chạy trọn luồng trên giao diện: tải JD → tải CV → báo cáo Fit → phỏng vấn hội thoại → trang kết quả.
- Backend: `GEMINI_BACKEND=vertex`, model `gemini-3.8-flash`. Prompt sinh câu `IPERS-v1`, chấm điểm `SEC03-v4`.
- **Kịch bản cố định theo role:** mỗi role luôn dùng cùng JD, cùng CV, cùng bộ câu trả lời mẫu (chọn theo từ khoá câu hỏi). 3 role: FE Junior (3 phiên), BE Senior (4 phiên), QA Junior (3 phiên).
- 3 phiên đầu (`6b10f4…`, 04:45–04:51) chạy trước F-17.1 / F-17.2. Hai sửa đổi đó chỉ đổi bước bóc tách JD/CV, không đổi lời gọi AI trong phiên phỏng vấn, nên số token phiên so sánh được với 7 phiên sau (08:22–08:38).
- Câu trả lời mẫu có câu lạc đề nên điểm thấp (0,9–2,7 / 10). Điều này không ảnh hưởng số token đầu vào, nhưng câu trả lời yếu ít kích hoạt AI hỏi nối tiếp hơn.

| Phiên | Role | Sinh câu hỏi (vào / ra / tổng) | Chấm điểm (vào / ra / tổng) | AI hỏi nối tiếp* | **Tổng cả phiên** | Lượt (nối tiếp) | Điểm |
|---|---|--:|--:|--:|--:|--:|--:|
| `6b10f422…` | FE | 1.148 / 916 / 2.064 | 2.559 / 1.778 / 4.337 | 860 | **7.261** | 8 (2) | 1,4 |
| `6b112729…` | FE | 1.398 / 796 / 2.194 | 2.989 / 1.562 / 4.551 | 463 | **7.208** | 9 (3) | 2,5 |
| `6b11290f…` | FE | 1.364 / 586 / 1.950 | 2.961 / 2.030 / 4.991 | 889 | **7.830** | 9 (3) | 2,7 |
| `6b10f4b0…` | BE | 1.557 / 595 / 2.152 | 2.835 / 1.958 / 4.793 | 975 | **7.920** | 8 (2) | 1,8 |
| `6b1126c1…` | BE | 1.545 / 570 / 2.115 | 2.765 / 1.557 / 4.322 | 520 | **6.957** | 8 (2) | 2,3 |
| `6b11286f…` | BE | 1.520 / 475 / 1.995 | 2.764 / 1.840 / 4.604 | 418 | **7.017** | 8 (2) | 1,0 |
| `6b1129f6…` | BE | 1.544 / 438 / 1.982 | 2.734 / 2.030 / 4.764 | 0 | **6.746** | 8 (2) | 1,6 |
| `6b10f572…` | QA | 1.280 / 441 / 1.721 | 2.393 / 1.255 / 3.648 | 456 | **5.825** | 7 (1) | 0,9 |
| `6b1129a5…` | QA | 1.342 / 453 / 1.795 | 2.387 / 1.308 / 3.695 | 0 | **5.490** | 7 (1) | 1,3 |
| `6b112a81…` | QA | 1.314 / 447 / 1.761 | 2.384 / 1.492 / 3.876 | 0 | **5.637** | 7 (1) | 1,1 |
| **Trung bình (10 phiên)** | | **1.973** | **4.358** | **458** | **6.789** | | |

\* = tổng cả phiên (`session.metadata.totalTokens`) trừ sinh câu và chấm điểm, tức token AI hỏi nối tiếp (probe). Bằng 0 nghĩa là câu nối tiếp lấy từ ngân hàng câu hỏi, không gọi AI (đúng thiết kế F-06: AI probe chỉ chạy ở vùng xám, tối đa 2 / phiên).

**Theo role:** FE TB **7.433** token / phiên, BE **7.160**, QA **5.651**. Cả 10 phiên: nhỏ nhất 5.490, lớn nhất 7.920, độ lệch chuẩn ≈ 870.

**Đọc kết quả:**
- **Chấm điểm chiếm khoảng 64%** token của một phiên, sinh câu hỏi khoảng 29%, AI hỏi nối tiếp khoảng 7%. Muốn giảm chi phí thì giảm ở bước chấm điểm trước.
- Chấm điểm tăng theo số câu được chấm: phiên 7 lượt ~3.700, phiên 9 lượt ~4.800. QA ít token nhất vì ít câu nối tiếp hơn.
- Sinh câu hỏi ổn định (1.721–2.194) vì số câu chính cố định (`QUESTION_COUNT = 5`).
- Chấm điểm trên app thật (TB 4.358) cao hơn bộ đánh giá C3 (3.342), vì phiên thật có thêm câu nối tiếp, mà mỗi câu nối tiếp cũng được chấm.

**Phiên bị loại và mẫu phụ (không tính vào bảng trên):**
- `6b112834…` (QA, 08:28): Vertex quá thời gian 3 lần khi bóc tách CV (log `PROVIDER_TIMEOUT` × 3 → `CV_AI_PROVIDER_UNAVAILABLE`). CV rơi về LEXICAL, không có gợi ý phỏng vấn từ AI, nên bước sinh câu không gọi AI (0 token), tổng chỉ 3.857. Phiên vẫn COMPLETED nhưng không đại diện cho phiên bình thường; đã chạy bù `6b112a81…`. Đây cũng là bằng chứng đường dự phòng hoạt động đúng khi AI lỗi.
- `6b110126…` (7.449) và `6b1101af…` (7.326): 2 phiên BE cùng kịch bản, chạy lúc 05:41–05:44 trong lúc gỡ lỗi F-20.4, chưa từng ghi vào tài liệu. Số nằm trong khoảng của bảng; giữ làm mẫu phụ.

**Lệnh `npm run metrics:token-baseline`** (đã sửa ở F-17) lấy **10 phiên COMPLETED mới nhất** trong DB, nên lần chạy 03/12 gồm cả phiên bị loại và 2 mẫu phụ, thiếu 3 phiên F-20: "Average total tokens/session" = 6.552, "Average total tokens/call" = 3.066 (20 lần gọi sinh câu / chấm điểm). Bảng trên lấy đúng 10 phiên đã chọn bằng script tạm đọc cùng hai nguồn (`ProviderUsageAttempt` theo thao tác + `session.metadata`).

**Chưa có trong báo cáo:** token bóc tách JD/CV và token STT (giọng nói, phiên FE trả lời câu 1 bằng giọng nói).

### Số đo thật đầu tiên: chấm điểm (bộ đánh giá C3, 25/11/2026)
Không thuộc baseline 10 phiên ở trên (đo riêng lời gọi chấm điểm, không chạy app), nhưng là số token **thật** của Gemini cho loại request đắt nhất. Nguồn: `npm run metrics:scoring-eval`, chi tiết ở [scoring-eval.md](scoring-eval.md).

| Loại request | Model | Số mẫu | Token / lần (TB) | Nhỏ nhất | Lớn nhất | Ghi chú |
|---|---|--:|--:|--:|--:|---|
| EVALUATION (chấm 1 buổi 5 câu, prompt `SEC03-v4`) | gemini-3.6-flash, nhiệt độ 0,5 | 13 | 3.342 | 3.075 | 3.710 | TB 1.744 token vào, 1.598 ra; `GEMINI_THINKING_BUDGET=1024` |

### Ghi chú về script

**Lưu ý khi đọc output của script:** trước F-17, dòng `LEGACY EVALUATE_ANSWERS` thực chất là **tổng token cả phiên**, và số "Average total tokens/call" trộn nó với số của từng lần gọi. **Đã sửa (F-17, 03/12/2026):** dòng phiên nay ghi `SESSION_TOTAL` (chỉ phiên COMPLETED), script in hai số riêng: "Average total tokens/session" và "Average total tokens/call".

## Sau khi sửa
_(trống: điền khi có thay đổi prompt / model / `maxOutputTokens` tiếp theo, chạy lại đúng các kịch bản ở bảng baseline)_

## So sánh
| Chỉ số | Trước | Sau | Chênh lệch |
|---|--:|--:|--:|
| Trung bình tổng token / phiên phỏng vấn (sinh + hội thoại + chấm) | 6.789 (03/12, `SEC03-v4`) | 9.473 (16/12, `SEC03-v5`) | +40% |
| Trung bình token chấm điểm / phiên | 4.358 | 4.214 | −3% |

Chi tiết và lý do ở mục "P6-14" bên dưới.

## Sau SEC03-v4.1 (15/12/2026): nhận xét một ngôn ngữ + bỏ lộ trình học khỏi prompt chấm

Đo bằng bộ đánh giá chấm điểm (`npm run metrics:scoring-eval`, 8 buổi × 5 câu × 3 lần = 24 lần gọi), cùng model `gemini-3.8-flash`, nhiệt độ 0,5, cùng bộ câu trả lời; chỉ đổi prompt.

| Prompt | Token vào (TB) | Token ra (TB) | Tổng / lần chấm 1 buổi | Lỗi |
|---|---|---|---|---|
| `SEC03-v4` (nhận xét song ngữ + `learningPath` do AI sinh) | 1.786 | 1.542 | **3.328** | 0/24 |
| `SEC03-v4.1` (nhận xét một ngôn ngữ, lộ trình học do code dựng) | 1.790 | 945 | **2.735** | 0/24 |
| Chênh lệch | +0% | **−39%** | **−18%** | |

- Giảm toàn bộ ở token **ra**: AI không còn viết mỗi nhận xét hai lần và không viết lộ trình học. Token vào gần như giữ nguyên (prompt ngắn đi vài dòng, thêm `feedbackLanguage`).
- Chất lượng chấm không đổi: độ lệch chuẩn qua 3 lần chấm TB 0,19 (như cũ), lệch tuyệt đối với người chấm 0,71 → 0,69, Spearman 0,88 → 0,89 (báo cáo `scoring-eval.gemini-3.8-flash.md`; kết quả v4 giữ ở `scoring-eval-results.gemini-3.8-flash.gemini-3.8-flash.SEC03-v4.t0.5.json`).
- **Ước tính** trên phiên thật (chưa đo lại): chấm điểm TB 4.358 × 0,82 ≈ 3.570 → tổng phiên ≈ 6.789 − 790 ≈ **6.000 token**. Số chính thức cần 10 phiên thật trên app (P6-14).

## P6-14: 10 phiên thật trên app, prompt chấm SEC03-v5 (16/12/2026)

> **Đọc trước:** đo trên bản `SEC03-v5` **chưa commit** (việc V5-1 của một phiên làm việc khác, đang chờ duyệt). Ảnh chụp diff `prompt-security.ts` lúc đo có mã băm `4b055df7739ccc58`; cả 10 phiên đều lưu `aiPromptVersions.evaluation = "SEC03-v5"`. Nếu v5 đổi thêm trước khi commit thì phần chấm điểm cần đo lại.

**Cách chạy:**
- Cùng script và kịch bản cố định như ngày 03/12 (`e2e-insights/run-f20-gemini.mjs`: tải JD → tải CV → phỏng vấn hội thoại → trang kết quả, trên giao diện). FE Junior 3 phiên (câu chính đầu tiên trả lời bằng giọng nói), BE Senior 4 phiên, QA Junior 3 phiên. Model `gemini-3.8-flash` qua Vertex, sinh câu `IPERS-v1`, bóc tách `EXTRACT-v4`, STT `STT-v1`.
- Backend riêng cổng 3001, không bật chế độ theo dõi file, nên code được giữ nguyên trong suốt lúc đo. Trước khi đo đã xoá hết JD/CV cũ của tài khoản test để phiên đầu mỗi role bắt buộc bóc tách thật.
- Script phải sửa 2 chỗ cho khớp giao diện hiện tại: bấm "Phỏng vấn dạng chat" ở màn hình chờ (UI phòng gọi) và coi lời nhắc "quay lại câu hỏi" (REDIRECT-1) là một lượt.
- Nguồn số: sinh câu và chấm điểm từ `ProviderUsageAttempt`; nối tiếp / hỏi lại / lạc đề / câu kết = `session.metadata.totalTokens` trừ sinh câu và chấm điểm; bóc tách JD/CV từ log `intake.extracted` (TOKEN-1); STT từ log `stt.transcribed`.

| Phiên | Role | Bóc tách JD | Bóc tách CV | Sinh câu | Nối tiếp / hỏi lại / lạc đề / câu kết* | STT | Chấm điểm | **Phiên phỏng vấn** (sinh + hội thoại + chấm) | **Cả luồng** | Lượt (nhắc lại) | Điểm |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| `6b2249d4…` | FE-1 | 2.887 | 3.707 | 1.896 | 2.551 | 825 | 4.386 | **8.833** | **16.252** | 9 (2) | 3,2 |
| `6b224bd3…` | FE-2 | 2.865 | 4.655 | 1.765 | 3.850 | 807 | 4.383 | **9.998** | **18.325** | 9 (3) | 2,4 |
| `6b224d70…` | FE-3 | 2.799 | 4.537 | 1.703 | 3.483 | 806 | 3.977 | **9.163** | **17.305** | 8 (3) | 1,8 |
| `6b224ab8…` | BE-1 | 3.344 | 4.081 | 2.137 | 4.080 | 0 | 4.445 | **10.662** | **18.087** | 9 (3) | 1,0 |
| `6b224c4d…` | BE-2 | 3.376 | 4.931 | 2.144 | 3.652 | 0 | 4.478 | **10.274** | **18.581** | 9 (2) | 1,7 |
| `6b224e18…` | BE-3 | 3.323 | 4.241 | 2.042 | 3.566 | 0 | 4.504 | **10.112** | **17.676** | 9 (3) | 1,3 |
| `6b225065…` | BE-4 | 3.432 | 4.118 | 2.019 | 3.083 | 0 | 4.231 | **9.333** | **16.883** | 9 (2) | 1,7 |
| `6b224b63…` | QA-1 | 2.884 | 3.481 | 2.303 | 3.024 | 0 | 4.063 | **9.390** | **15.755** | 8 (3) | 1,9 |
| `6b224ca2…` | QA-2 | 2.767 | 3.454 | 2.060 | 2.511 | 0 | 3.742 | **8.313** | **14.534** | 7 (3) | 0,6 |
| `6b225194…` | QA-3 | 2.820 | 3.459 | 2.117 | 2.600 | 0 | 3.931 | **8.648** | **14.927** | 7 (3) | 0,8 |
| **Trung bình** | | **3.050** | **4.066** | **2.019** | **3.240** | **244** | **4.214** | **9.473** | **16.833** | | |

\* Gồm AI hỏi nối tiếp (probe), kiểm tra lạc đề (`IRELEVANCE-v1`), trả lời câu hỏi cuối buổi (`ICLOSING-v1`) và hỏi lại (`ICLARIFY-v1`). `session.metadata` chỉ lưu tổng nên không tách được từng loại. "Lượt" là số lượt `ANSWER_TURN`; "nhắc lại" là số lần người phỏng vấn nhắc quay lại câu hỏi (`CLARIFY_TURN`).

**Theo role (cả luồng / phiên phỏng vấn):** FE **17.294** / 9.331, BE **17.807** / 10.095, QA **15.072** / 8.784. Cả luồng: nhỏ nhất 14.534, lớn nhất 18.581, độ lệch chuẩn ≈ 1.422. Riêng phiên phỏng vấn: 8.313–10.662, độ lệch chuẩn ≈ 767.

**Cơ cấu (cả luồng):** bóc tách JD + CV **42%**, chấm điểm 25%, hội thoại (nối tiếp / lạc đề / câu kết) 19%, sinh câu 12%, STT 1,4%.

**Phiên đầu và phiên lặp:**
| | Cả luồng (TB) | Phiên phỏng vấn (TB) |
|---|--:|--:|
| Phiên đầu (FE-1, BE-1, QA-1) | 16.698 | 9.628 |
| Phiên lặp (7 phiên còn lại, cùng file JD/CV) | 16.890 | 9.406 |
| Phiên lặp **nếu bộ đệm bóc tách hoạt động** (bóc tách = 0) | ≈ 9.636 | 9.406 |

Phiên lặp **không rẻ hơn** phiên đầu: cả 26 lần bóc tách trong lúc đo đều gọi AI, không lần nào trúng bộ đệm, kể cả BE tải lại đúng file `jd.pdf` / `cv.pdf` (token vào giống hệt từng lần: 2.284 / 2.541). Nguyên nhân: ở bước xác nhận, giao diện `/setup` luôn gửi `PATCH` hồ sơ JD / CV (`useFitFlow.confirmJdRequirements` / `confirmCvSkills`, kể cả khi người dùng không sửa gì), và backend đổi `sourceHash` thành mã băm có `Date.now()` (`deriveEditedSourceHash` trong `intake.controller.ts`). Lần tải sau tính ra `sourceHash` của chữ gốc nên không còn khớp. **Đây là lỗi**, chưa sửa trong lượt đo này (ghi ở nhật ký mục P6-14). Sửa xong thì phiên lặp tiết kiệm ≈ 7.100 token (−43%). Đã sửa sau đó ở CACHE-1 (16/12/2026, tách `editHash` khỏi `sourceHash`); chưa đo lại trên app.

**Quy ra tiền** (giá Vertex `gemini-3.8-flash` giai đoạn giới thiệu tới 31/12/2026: 0,75 USD / 1 triệu token vào, 3,75 USD / 1 triệu token ra; theo [trang giá Vertex AI](https://cloud.google.com/vertex-ai/generative-ai/pricing), cần xem lại trên trang khi dùng số này):
| Phần | Token vào / ra (TB mỗi phiên) | USD / phiên |
|---|--:|--:|
| Phiên phỏng vấn | 7.434 / 2.038 | 0,0132 |
| Bóc tách JD + CV | 4.570 / 2.546 | 0,0130 |
| STT (tính theo giá chữ; giá âm thanh có thể cao hơn) | 244 / — | 0,0002 |
| **Cả luồng** | | **≈ 0,026 USD** (~670 đồng với 25.500 đ/USD) |

Nếu bộ đệm bóc tách hoạt động thì phiên lặp còn ≈ 0,013 USD. Từ 2027 giá có thể tăng gấp đôi (một trang của Google nêu 1,5 / 7,5 USD nhưng chưa xác nhận cho model này).

**So với ngày 03/12 (cùng kịch bản, cùng cách đếm phiên phỏng vấn):**
| Chỉ số | 03/12 (`SEC03-v4`) | 16/12 (`SEC03-v5`) | Chênh lệch |
|---|--:|--:|--:|
| Sinh câu / phiên | 1.973 | 2.019 | +2% |
| Chấm điểm / phiên | 4.358 | 4.214 | −3% |
| Nối tiếp / hỏi lại / lạc đề / câu kết | 458 | 3.240 | **×7** |
| **Phiên phỏng vấn** | **6.789** | **9.473** | **+40%** |
| Bóc tách JD + CV, STT | chưa đo | 7.116 + 244 | |

**Đọc kết quả:**
- **Chấm điểm gần như không đổi** (−3%). Ước tính 15/12 (giảm còn ≈ 3.570 nhờ v4.1) không thành hiện thực: v5 viết lý do chấm dài hơn (ý chính phải được giải thích, phát biểu sai mất ý), bù lại phần v4.1 đã cắt. Số này chỉ đúng cho v5 đang chờ duyệt.
- **Phần tăng nằm ở hội thoại:** từ 03/12 đã thêm REDIRECT-1 (AI kiểm tra lạc đề), CLOSE-1 (AI trả lời câu hỏi cuối buổi), CLARIFY-1. Bộ câu trả lời mẫu cố ý có câu lạc đề, nên mỗi phiên bị nhắc lại 2–3 lần và gọi AI kiểm tra lạc đề nhiều lần; người dùng thật trả lời đúng ý sẽ tốn ít hơn. Số 3.240 nên xem là **cận trên** cho phần hội thoại.
- **Bóc tách JD/CV là phần đắt nhất của cả luồng** (42%) và hiện tốn lại mỗi lần tải do lỗi bộ đệm ở trên.
- **Số đo là cận dưới của chi phí thật:** lời gọi AI bị lỗi không trả `usage` nên không đếm được. Trong lúc đo có 7 lần bóc tách quá thời gian rồi thử lại (`PROVIDER_TIMEOUT`, một lần bóc tách JD mất 127 s), 8 lần kiểm tra lạc đề quá 12 s và 5 lần trả về bị cắt (`PROVIDER_FINISH_MAX_TOKENS`, chữ ra chỉ 2–9 ký tự; ít nhất 4 lần là kiểm tra lạc đề, có vẻ phần "suy nghĩ" của model ăn hết hạn mức đầu ra). Google có thể vẫn tính tiền các lần này.
- **G3 (≤ 2.500 token / phiên) không đạt được với kiến trúc hiện tại:** riêng chấm điểm đã 4.214. Mốc 2.500 thiết kế cho hướng "AI chỉ trích bằng chứng" đã bỏ ở ADR 006. Mục tiêu mới (**chủ dự án đã chốt 16/12/2026**, G3 trong checklist): **phiên phỏng vấn ≤ 11.000 token, cả luồng ≤ 19.000 token, chi phí ≤ 0,03 USD / buổi** theo giá hiện tại. Cả 10 phiên đều đạt (lớn nhất 10.662 / 18.581 / ≈ 0,029 USD); mốc chặt hơn 10.000 / 18.000 thì 3 phiên vượt (BE-1, BE-2, BE-3 / FE-2, BE-1, BE-2). Sửa lỗi bộ đệm bóc tách thì phiên lặp còn ≈ 9.600 token cả luồng.

**Phiên hỏng và mẫu bị loại (không tính vào bảng):**
- 2 phiên ở lượt chạy đầu (`6b224604…`, `6b22474e…`): script chưa biết màn hình chờ mới nên dừng ở đó; đã sinh câu (có token sinh câu) nhưng không trả lời. Bóc tách JD/CV của 2 lượt này nằm trong log nhưng không tính.
- 1 phiên FE dừng ở lượt 3 vì script chưa nhận lời nhắc quay lại câu hỏi là một lượt.
- QA-3 lượt đầu: tải JD lỗi 422 `FILE_PARSE_FAILED` (bộ đọc PDF quá 5 s do máy đang chạy nặng; cùng file đã đọc được 2 lần trước đó). Đã chạy bù (`6b225194…`).
