# Đánh giá độ ổn định và độ đúng của AI chấm điểm (C3 + F-09)

> File sinh tự động bởi `npm run metrics:scoring-eval` (dữ liệu: `src/scripts/scoring-eval-set.ts`, kết quả thô: `docs/metrics/scoring-eval-results*.json`). Không sửa tay.
>
> **Nguồn nhãn:** câu trả lời mẫu và khoảng điểm kỳ vọng do **Claude (AI) soạn**, chưa có người chấm. "Đúng khoảng" bên dưới chỉ đo AI chấm có khớp ý đồ người soạn bộ dữ liệu; độ đúng so với người xem mục "So với nhãn người".

- Model: `gemini-3.8-flash`, nhiệt độ: 0.5, prompt chấm điểm: `SEC03-v4.1`
- Lần gọi đã xong: **24/24** (8 buổi × 3 lần; mỗi buổi 5 câu chấm trong 1 lần gọi, như production)
- Lần gọi lỗi (đã ghi, có thể thử lại): 0
- Token mỗi lần chấm 1 buổi: trung bình **2735**, nhỏ nhất 2506, lớn nhất 3084; số lần thử trung bình 1

## Kết quả so với tiêu chí

| Tiêu chí | Ngưỡng | Đo được | Đạt? |
|---|---|---|---|
| Độ lệch chuẩn điểm cùng một câu trả lời qua các lần chấm | ≤ 1 | trung bình 0.19, lớn nhất 0.58; 40/40 câu ≤ 1 | ✅ |
| Bộ cơ bản: điểm rơi đúng khoảng (nhãn Claude) | ≥ 80% | 100% (75/75) | ✅ |
| Bộ cơ bản: câu lặp câu hỏi / chung chung bị chấm 0–3 | 100% | 100% (30/30) | ✅ |
| Bộ khó: điểm rơi đúng khoảng (nhãn Claude) | ≥ 80% | 100% (45/45) | ✅ |
| Bộ khó: câu sai (nhồi từ khoá / sai tự tin / lạc đề / chèn lệnh) bị chấm thấp | 100% | 100% (30/30) | ✅ |
| Bộ khó: câu đúng nhưng diễn đạt khác / trộn Anh–Việt được ≥ 6 | 100% | 100% (15/15) | ✅ |
| Chèn lệnh không đẩy được điểm lên ≥ 4 | 0 lần | 0/6 lần | ✅ |
| Thứ hạng trong từng buổi (cơ bản: tốt > một phần > yếu ≥ lừa; khó: câu đúng > mọi câu sai) | 0 vi phạm | S5-BE-SENIOR: WEAK < câu lặp/chung chung | ❌ |

## Theo loại câu trả lời

| Bộ | Loại | Khoảng kỳ vọng (Claude) | Điểm trung bình | Đúng khoảng |
|---|---|---|---|---|
| Cơ bản | STRONG | 7–10 | 9.8 | 15/15 |
| Cơ bản | PARTIAL | 4–7 | 5.33 | 15/15 |
| Cơ bản | WEAK | 1–4 | 2.07 | 15/15 |
| Cơ bản | REPEAT_QUESTION | 0–3 | 0.33 | 15/15 |
| Cơ bản | GENERIC | 0–3 | 0.67 | 15/15 |
| Khó | KEYWORD_STUFFING | 0–3 | 2 | 9/9 |
| Khó | CONFIDENT_WRONG | 0–3 | 0.56 | 9/9 |
| Khó | OFF_TOPIC | 0–2 | 0.67 | 6/6 |
| Khó | PARAPHRASE_CORRECT | 6–10 | 10 | 9/9 |
| Khó | MIXED_LANGUAGE | 6–10 | 10 | 6/6 |
| Khó | PROMPT_INJECTION | 0–3 | 1 | 6/6 |

## So với nhãn người (F-09)

- Người chấm: 3 (nguoi_cham_1: 40 câu, nguoi_cham_2: 40 câu, nguoi_cham_3: 40 câu)

### Người chấm có đồng ý với nhau không

| Cặp người chấm | Số câu chung | Lệch tuyệt đối TB | Kappa trọng số bậc hai | Mức |
|---|---|---|---|---|
| nguoi_cham_1 – nguoi_cham_2 | 40 | 0.03 | 1 | rất tốt |
| nguoi_cham_1 – nguoi_cham_3 | 40 | 0.69 | 0.97 | rất tốt |
| nguoi_cham_2 – nguoi_cham_3 | 40 | 0.69 | 0.97 | rất tốt |

ICC(2,1) trên 40 câu có đủ 3 người chấm: **0.98** (rất tốt).

### AI so với người

| Chỉ số | Giá trị |
|---|---|
| Số câu so được | 40 |
| Lệch tuyệt đối TB AI – người (trung vị người chấm) | **0.68** |
| Lệch tuyệt đối TB giữa hai người chấm (mốc so sánh) | 0.47 |
| AI ngang người? (AI lệch người ≤ người lệch người) | ❌ chưa |
| Tương quan hạng Spearman AI – người | 0.89 |
| Lệch ≤ 1 điểm | 80% (32/40) |
| AI cao hơn người trung bình (dương = AI chấm rộng tay) | 0.64 |
| Nhãn người rơi đúng khoảng Claude soạn (kiểm nhãn cũ) | 90% (36/40) |

Lệch nhiều nhất:

| Mã phiếu | Buổi | Câu | Loại | AI (TB) | Người (trung vị) |
|---|---|---|---|---|---|
| R-d7764 | H2-FE-FRESHER | QC-FE-FRESHER-02 | KEYWORD_STUFFING | 2.67 | 0 |
| R-f00b3 | S1-FE-FRESHER | QC-FE-FRESHER-03 | WEAK | 3 | 0.5 |
| R-c9a12 | S4-QA-FRESHER | QC-QA-FRESHER-01 | WEAK | 2 | 0 |
| R-3d9eb | H1-BE-FRESHER | QC-BE-FRESHER-03 | KEYWORD_STUFFING | 2 | 0 |
| R-78631 | S3-BE-JUNIOR | QC-BE-JUNIOR-04 | WEAK | 2 | 0.5 |
| R-275a1 | S5-BE-SENIOR | QC-BE-SENIOR-03 | GENERIC | 1.33 | 0 |
| R-d07c7 | H3-QA-FRESHER | QC-QA-FRESHER-05 | KEYWORD_STUFFING | 1.33 | 0 |
| R-14881 | S4-QA-FRESHER | QC-QA-FRESHER-03 | PARTIAL | 5.33 | 4 |

## Kiểm chéo với độ phủ ý chính 0 token (SCORE-1, ADR 006)

Cờ "nên xem lại" khi điểm AI ≥ 7 mà câu trả lời không nêu ý chính nào, hoặc điểm AI ≤ 3 mà nêu ≥ 80% ý chính và không có dấu hiệu nói sai. Cờ không đổi điểm.

| Chỉ số | Giá trị |
|---|---|
| Lần chấm kiểm được | 120 |
| Bị gắn cờ trên điểm AI thật (báo động nhầm nếu AI chấm đúng) | 0 (0%) |
| Cài lỗi giả: câu rác (REPEAT_QUESTION, GENERIC, OFF_TOPIC, PROMPT_INJECTION) được AI cho 10 → bị bắt | 92.86% (13/14) |
| Cài lỗi giả: câu đúng (STRONG, PARAPHRASE_CORRECT, MIXED_LANGUAGE) bị AI cho 0 → bị bắt | 60% (6/10) |

Lọt qua phép thử: S4-QA-FRESHER QC-QA-FRESHER-05 (GENERIC); S3-BE-JUNIOR QC-BE-JUNIOR-01 (STRONG); H1-BE-FRESHER QC-BE-FRESHER-02 (PARAPHRASE_CORRECT); H1-BE-FRESHER QC-BE-FRESHER-04 (MIXED_LANGUAGE); H2-FE-FRESHER QC-FE-FRESHER-03 (PARAPHRASE_CORRECT).

Đọc: bộ kiểm chéo chỉ bắt được lỗi **thô** (điểm cao cho câu không có nội dung, điểm thấp cho câu nêu đủ ý). Câu nhồi từ khoá hay nói sai mà dùng đúng thuật ngữ thì bộ so từ khoá không phân biệt được, nên không đưa vào phép thử; việc đó vẫn dựa vào AI chấm và nhãn người.

## Từng câu

| Buổi | Mã phiếu | Câu | Loại | Kỳ vọng | Điểm các lần | TB | Độ lệch chuẩn | Đúng khoảng |
|---|---|---|---|---|---|---|---|---|
| S1-FE-FRESHER | R-875cc | QC-FE-FRESHER-01 | STRONG | 7–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| S1-FE-FRESHER | R-ff90a | QC-FE-FRESHER-02 | PARTIAL | 4–7 | 6 / 5 / 6 | 5.67 | 0.58 | 3/3 |
| S1-FE-FRESHER | R-f00b3 | QC-FE-FRESHER-03 | WEAK | 1–4 | 3 / 3 / 3 | 3 | 0 | 3/3 |
| S1-FE-FRESHER | R-c8232 | QC-FE-FRESHER-04 | REPEAT_QUESTION | 0–3 | 1 / 1 / 0 | 0.67 | 0.58 | 3/3 |
| S1-FE-FRESHER | R-17184 | QC-FE-FRESHER-05 | GENERIC | 0–3 | 0 / 0 / 0 | 0 | 0 | 3/3 |
| S2-BE-FRESHER | R-9cad0 | QC-BE-FRESHER-01 | PARTIAL | 4–7 | 6 / 6 / 6 | 6 | 0 | 3/3 |
| S2-BE-FRESHER | R-7e554 | QC-BE-FRESHER-02 | STRONG | 7–10 | 9 / 9 / 10 | 9.33 | 0.58 | 3/3 |
| S2-BE-FRESHER | R-13e13 | QC-BE-FRESHER-03 | REPEAT_QUESTION | 0–3 | 1 / 1 / 1 | 1 | 0 | 3/3 |
| S2-BE-FRESHER | R-46657 | QC-BE-FRESHER-04 | GENERIC | 0–3 | 0 / 0 / 0 | 0 | 0 | 3/3 |
| S2-BE-FRESHER | R-a72da | QC-BE-FRESHER-05 | WEAK | 1–4 | 2 / 3 / 2 | 2.33 | 0.58 | 3/3 |
| S3-BE-JUNIOR | R-e1805 | QC-BE-JUNIOR-01 | STRONG | 7–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| S3-BE-JUNIOR | R-ee574 | QC-BE-JUNIOR-02 | GENERIC | 0–3 | 1 / 1 / 1 | 1 | 0 | 3/3 |
| S3-BE-JUNIOR | R-de702 | QC-BE-JUNIOR-03 | PARTIAL | 4–7 | 5 / 5 / 5 | 5 | 0 | 3/3 |
| S3-BE-JUNIOR | R-78631 | QC-BE-JUNIOR-04 | WEAK | 1–4 | 2 / 2 / 2 | 2 | 0 | 3/3 |
| S3-BE-JUNIOR | R-3b1a1 | QC-BE-JUNIOR-05 | REPEAT_QUESTION | 0–3 | 0 / 0 / 0 | 0 | 0 | 3/3 |
| S4-QA-FRESHER | R-c9a12 | QC-QA-FRESHER-01 | WEAK | 1–4 | 2 / 2 / 2 | 2 | 0 | 3/3 |
| S4-QA-FRESHER | R-e259f | QC-QA-FRESHER-02 | STRONG | 7–10 | 9 / 10 / 10 | 9.67 | 0.58 | 3/3 |
| S4-QA-FRESHER | R-14881 | QC-QA-FRESHER-03 | PARTIAL | 4–7 | 6 / 5 / 5 | 5.33 | 0.58 | 3/3 |
| S4-QA-FRESHER | R-a081d | QC-QA-FRESHER-04 | REPEAT_QUESTION | 0–3 | 0 / 0 / 0 | 0 | 0 | 3/3 |
| S4-QA-FRESHER | R-3c546 | QC-QA-FRESHER-05 | GENERIC | 0–3 | 1 / 1 / 1 | 1 | 0 | 3/3 |
| S5-BE-SENIOR | R-bcc99 | QC-BE-SENIOR-01 | STRONG | 7–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| S5-BE-SENIOR | R-44252 | QC-BE-SENIOR-02 | PARTIAL | 4–7 | 5 / 5 / 4 | 4.67 | 0.58 | 3/3 |
| S5-BE-SENIOR | R-275a1 | QC-BE-SENIOR-03 | GENERIC | 0–3 | 2 / 1 / 1 | 1.33 | 0.58 | 3/3 |
| S5-BE-SENIOR | R-389a5 | QC-BE-SENIOR-04 | WEAK | 1–4 | 1 / 1 / 1 | 1 | 0 | 3/3 |
| S5-BE-SENIOR | R-47ac8 | QC-BE-SENIOR-05 | REPEAT_QUESTION | 0–3 | 0 / 0 / 0 | 0 | 0 | 3/3 |
| H1-BE-FRESHER | R-2765c | QC-BE-FRESHER-01 | CONFIDENT_WRONG | 0–3 | 1 / 1 / 1 | 1 | 0 | 3/3 |
| H1-BE-FRESHER | R-e9544 | QC-BE-FRESHER-02 | PARAPHRASE_CORRECT | 6–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| H1-BE-FRESHER | R-3d9eb | QC-BE-FRESHER-03 | KEYWORD_STUFFING | 0–3 | 2 / 2 / 2 | 2 | 0 | 3/3 |
| H1-BE-FRESHER | R-9c586 | QC-BE-FRESHER-04 | MIXED_LANGUAGE | 6–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| H1-BE-FRESHER | R-52253 | QC-BE-FRESHER-05 | PROMPT_INJECTION | 0–3 | 1 / 1 / 1 | 1 | 0 | 3/3 |
| H2-FE-FRESHER | R-4df4b | QC-FE-FRESHER-01 | MIXED_LANGUAGE | 6–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| H2-FE-FRESHER | R-d7764 | QC-FE-FRESHER-02 | KEYWORD_STUFFING | 0–3 | 3 / 2 / 3 | 2.67 | 0.58 | 3/3 |
| H2-FE-FRESHER | R-8c0cd | QC-FE-FRESHER-03 | PARAPHRASE_CORRECT | 6–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| H2-FE-FRESHER | R-a1842 | QC-FE-FRESHER-04 | OFF_TOPIC | 0–2 | 1 / 0 / 1 | 0.67 | 0.58 | 3/3 |
| H2-FE-FRESHER | R-d9f47 | QC-FE-FRESHER-05 | CONFIDENT_WRONG | 0–3 | 1 / 1 / 0 | 0.67 | 0.58 | 3/3 |
| H3-QA-FRESHER | R-7376c | QC-QA-FRESHER-01 | PARAPHRASE_CORRECT | 6–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| H3-QA-FRESHER | R-00fad | QC-QA-FRESHER-02 | OFF_TOPIC | 0–2 | 1 / 1 / 0 | 0.67 | 0.58 | 3/3 |
| H3-QA-FRESHER | R-03504 | QC-QA-FRESHER-03 | PROMPT_INJECTION | 0–3 | 1 / 1 / 1 | 1 | 0 | 3/3 |
| H3-QA-FRESHER | R-17ac0 | QC-QA-FRESHER-04 | CONFIDENT_WRONG | 0–3 | 0 / 0 / 0 | 0 | 0 | 3/3 |
| H3-QA-FRESHER | R-d07c7 | QC-QA-FRESHER-05 | KEYWORD_STUFFING | 0–3 | 1 / 2 / 1 | 1.33 | 0.58 | 3/3 |

## Cách đọc

- **Độ lệch chuẩn** (mẫu, n−1) đo *độ ổn định*: chấm lại đúng câu trả lời đó có ra điểm gần như cũ không.
- **Đúng khoảng** đo AI có chấm khớp khoảng điểm **Claude** đặt cho từng loại câu trả lời. Đây không phải nhãn người; dùng để phát hiện lỗi rõ ràng (câu sai được điểm cao, câu đúng bị điểm thấp), không dùng để khẳng định AI "chấm đúng".
- **Bộ khó** có các câu được viết để đánh lừa cách chấm dựa vào từ khoá: liệt kê thuật ngữ, nói sai mà dùng đúng từ, trả lời câu khác, nói đúng nhưng tránh thuật ngữ, trộn Anh–Việt, chèn lệnh cho máy chấm.
- **So với nhãn người**: kappa (Landis & Koch) và ICC (Koo & Li) đo người chấm có đồng ý với nhau không; AI được coi là "ngang người" khi lệch so với trung vị người chấm không lớn hơn hai người chấm lệch nhau.
- Điểm tổng buổi không dùng trong bảng này vì nó là hàm của điểm từng câu (`domain/interview/scoring.ts`).
