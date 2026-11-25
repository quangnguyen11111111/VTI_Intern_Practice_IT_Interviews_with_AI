# Đánh giá độ ổn định và độ đúng của AI chấm điểm (C3)

> File sinh tự động bởi `npm run metrics:scoring-eval` (dữ liệu: `src/scripts/scoring-eval-set.ts`, kết quả thô: `docs/metrics/scoring-eval-results.json`). Không sửa tay.

- Model: `gemini-3.6-flash`, nhiệt độ: 0.5, prompt chấm điểm: `SEC03-v4`
- Lần gọi đã xong: **13/15** (5 buổi × 3 lần; mỗi buổi 5 câu chấm trong 1 lần gọi, như production)
- Lần gọi lỗi (đã ghi, có thể thử lại): 10 (AI_OUTPUT_INVALID, AI_RATE_LIMITED)
- Token mỗi lần chấm 1 buổi: trung bình **3342**, nhỏ nhất 3075, lớn nhất 3710; số lần thử trung bình 1

## Kết quả so với tiêu chí

| Tiêu chí (báo cáo đánh giá, Phase 2) | Ngưỡng | Đo được | Đạt? |
|---|---|---|---|
| Độ lệch chuẩn điểm cùng một câu trả lời qua các lần chấm | ≤ 1 | trung bình 0.2, lớn nhất 0.71; 25/25 câu ≤ 1 | ✅ |
| Tỉ lệ điểm rơi đúng khoảng kỳ vọng | ≥ 80% | 98.46% (64/65) | ✅ |
| Câu trả lời "lừa" (lặp câu hỏi / chung chung) bị chấm thấp (0–3) | 100% | 100% (26/26) | ✅ |
| Thứ hạng trong từng buổi: tốt > một phần > yếu ≥ lừa | 0 vi phạm | S5-BE-SENIOR: WEAK < câu lặp/chung chung | ❌ |

## Theo loại câu trả lời

| Loại | Khoảng kỳ vọng | Điểm trung bình | Đúng khoảng |
|---|---|---|---|
| STRONG | 7–10 | 10 | 13/13 |
| PARTIAL | 4–7 | 5.87 | 13/13 |
| WEAK | 1–4 | 2.4 | 12/13 |
| REPEAT_QUESTION | 0–3 | 0.8 | 13/13 |
| GENERIC | 0–3 | 0.63 | 13/13 |

## Từng câu

| Buổi | Câu | Loại | Kỳ vọng | Điểm các lần | TB | Độ lệch chuẩn | Đúng khoảng |
|---|---|---|---|---|---|---|---|
| S1-FE-FRESHER | QC-FE-FRESHER-01 | STRONG | 7–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| S1-FE-FRESHER | QC-FE-FRESHER-02 | PARTIAL | 4–7 | 6 / 7 / 7 | 6.67 | 0.58 | 3/3 |
| S1-FE-FRESHER | QC-FE-FRESHER-03 | WEAK | 1–4 | 4 / 4 / 4 | 4 | 0 | 3/3 |
| S1-FE-FRESHER | QC-FE-FRESHER-04 | REPEAT_QUESTION | 0–3 | 1 / 2 / 1 | 1.33 | 0.58 | 3/3 |
| S1-FE-FRESHER | QC-FE-FRESHER-05 | GENERIC | 0–3 | 0 / 0 / 0 | 0 | 0 | 3/3 |
| S2-BE-FRESHER | QC-BE-FRESHER-01 | PARTIAL | 4–7 | 6 / 6 / 6 | 6 | 0 | 3/3 |
| S2-BE-FRESHER | QC-BE-FRESHER-02 | STRONG | 7–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| S2-BE-FRESHER | QC-BE-FRESHER-03 | REPEAT_QUESTION | 0–3 | 2 / 2 / 2 | 2 | 0 | 3/3 |
| S2-BE-FRESHER | QC-BE-FRESHER-04 | GENERIC | 0–3 | 0 / 0 / 0 | 0 | 0 | 3/3 |
| S2-BE-FRESHER | QC-BE-FRESHER-05 | WEAK | 1–4 | 3 / 3 / 3 | 3 | 0 | 3/3 |
| S3-BE-JUNIOR | QC-BE-JUNIOR-01 | STRONG | 7–10 | 10 / 10 / 10 | 10 | 0 | 3/3 |
| S3-BE-JUNIOR | QC-BE-JUNIOR-02 | GENERIC | 0–3 | 1 / 2 / 2 | 1.67 | 0.58 | 3/3 |
| S3-BE-JUNIOR | QC-BE-JUNIOR-03 | PARTIAL | 4–7 | 5 / 6 / 6 | 5.67 | 0.58 | 3/3 |
| S3-BE-JUNIOR | QC-BE-JUNIOR-04 | WEAK | 1–4 | 3 / 3 / 3 | 3 | 0 | 3/3 |
| S3-BE-JUNIOR | QC-BE-JUNIOR-05 | REPEAT_QUESTION | 0–3 | 0 / 1 / 1 | 0.67 | 0.58 | 3/3 |
| S4-QA-FRESHER | QC-QA-FRESHER-01 | WEAK | 1–4 | 2 / 1 | 1.5 | 0.71 | 2/2 |
| S4-QA-FRESHER | QC-QA-FRESHER-02 | STRONG | 7–10 | 10 / 10 | 10 | 0 | 2/2 |
| S4-QA-FRESHER | QC-QA-FRESHER-03 | PARTIAL | 4–7 | 5 / 5 | 5 | 0 | 2/2 |
| S4-QA-FRESHER | QC-QA-FRESHER-04 | REPEAT_QUESTION | 0–3 | 0 / 0 | 0 | 0 | 2/2 |
| S4-QA-FRESHER | QC-QA-FRESHER-05 | GENERIC | 0–3 | 1 / 0 | 0.5 | 0.71 | 2/2 |
| S5-BE-SENIOR | QC-BE-SENIOR-01 | STRONG | 7–10 | 10 / 10 | 10 | 0 | 2/2 |
| S5-BE-SENIOR | QC-BE-SENIOR-02 | PARTIAL | 4–7 | 6 / 6 | 6 | 0 | 2/2 |
| S5-BE-SENIOR | QC-BE-SENIOR-03 | GENERIC | 0–3 | 1 / 1 | 1 | 0 | 2/2 |
| S5-BE-SENIOR | QC-BE-SENIOR-04 | WEAK | 1–4 | 0 / 1 | 0.5 | 0.71 | 1/2 |
| S5-BE-SENIOR | QC-BE-SENIOR-05 | REPEAT_QUESTION | 0–3 | 0 / 0 | 0 | 0 | 2/2 |

## Cách đọc

- **Độ lệch chuẩn** (mẫu, n−1) đo *độ ổn định*: chấm lại đúng câu trả lời đó có ra điểm gần như cũ không.
- **Đúng khoảng** đo *độ đúng* so với nhãn người gán. Nhãn là ý kiến của người viết bộ dữ liệu, cần chủ dự án duyệt lại; lệch nhiều ở một loại thì xem lại cả nhãn lẫn prompt.
- Điểm tổng buổi không dùng trong bảng này vì nó là hàm của điểm từng câu (`domain/interview/scoring.ts`).
