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
| Trung bình tổng token / phiên | 6.789 | — | — |
| Trung bình token chấm điểm / phiên | 4.358 | — | — |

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
