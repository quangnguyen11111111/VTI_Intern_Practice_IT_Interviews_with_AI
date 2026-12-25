# Hiệu chuẩn điểm Fit (F-17, FITJ)

> File sinh tự động bởi `npm run metrics:fit-calibration -- --set` / `-- --frozen` / `-- --report`. Không sửa tay.

Bộ dữ liệu: `src/scripts/fit-calibration-set.ts`, 30 cặp trên 6 JD: 18 cặp F-17 + 12 ca khó FITJ-2 (đổi stack, thiếu thâm niên, nhồi từ khoá, đổi vai trò). Engine `FIT-v3.0`, band: STRONG ≥ 75, MODERATE ≥ 55, STRETCH ≥ 35.

**Nguồn nhãn (đọc trước khi dùng số):**
- *Nhãn nháp*: `draftScore` do **Claude** soạn cùng lúc với JD/CV, không nhìn điểm engine. Đây **không** phải nhãn người: chỉ cho biết engine có khớp với giả định khi soạn bộ dữ liệu hay không.
- *Nhãn người*: 36 điểm từ 2 người chấm (nguoi_cham_2, nguoi_cham_3), file `fit-calibration-human-ratings.csv`. Ca khó FITJ-2 chưa có nhãn người.

## Bóc tách bằng AI (gemini-3.1-pro-preview, nhiệt độ 0): 30/30 cặp, FitPolicy v1

> ⚠️ Kết quả chấm bằng `FIT-v2.8`, engine hiện tại `FIT-v3.0`: chạy lại `-- --set`.

**So với nhãn nháp (Claude), 18 cặp F-17** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 8.3 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | +3.7 | Dương: engine chấm cao hơn người |
| Spearman | 0.94 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 83% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 61% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | n/a (cần ≥ 2 người / cặp) | Mức nhiễu sàn, engine khó tốt hơn mức này |

**So với nhãn nháp (Claude), 12 ca khó FITJ-2** (12 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 11.6 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | +2.8 | Dương: engine chấm cao hơn người |
| Spearman | 0.54 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 33% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 42% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 3/4 (75%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | n/a (cần ≥ 2 người / cặp) | Mức nhiễu sàn, engine khó tốt hơn mức này |

**So với nhãn người** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 8.4 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | -0.1 | Dương: engine chấm cao hơn người |
| Spearman | 0.92 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 72% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 67% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | 6.9 | Mức nhiễu sàn, engine khó tốt hơn mức này |

## Bóc tách LEXICAL (dự phòng, 0 token): 30/30 cặp, FitPolicy v1

> ⚠️ Kết quả chấm bằng `FIT-v2.8`, engine hiện tại `FIT-v3.0`: chạy lại `-- --set`.

**So với nhãn nháp (Claude), 18 cặp F-17** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 13.2 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | -10.7 | Dương: engine chấm cao hơn người |
| Spearman | 0.91 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 50% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 33% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | n/a (cần ≥ 2 người / cặp) | Mức nhiễu sàn, engine khó tốt hơn mức này |

**So với nhãn nháp (Claude), 12 ca khó FITJ-2** (12 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 12.6 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | -8.1 | Dương: engine chấm cao hơn người |
| Spearman | 0.22 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 42% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 25% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 1/4 (25%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | n/a (cần ≥ 2 người / cặp) | Mức nhiễu sàn, engine khó tốt hơn mức này |

**So với nhãn người** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 17.7 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | -14.4 | Dương: engine chấm cao hơn người |
| Spearman | 0.83 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 44% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 28% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | 6.9 | Mức nhiễu sàn, engine khó tốt hơn mức này |

## Chấm trên bản bóc tách đóng băng (FITJ-2): 30/30 cặp

Hồ sơ JD / CV bóc tách một lần bằng gemini-3.1-pro-preview (nhiệt độ 0), lưu ở `docs/metrics/fit-calibration-frozen-profiles.json`, nạp lại để chấm (`-- --frozen`, 0 token bóc tách). Mọi thay đổi cách chấm (FITJ-3, FITJ-5) so trên bảng này, không lẫn nhiễu bóc tách.

**So với nhãn nháp (Claude), 18 cặp F-17** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 8.3 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | +3.7 | Dương: engine chấm cao hơn người |
| Spearman | 0.94 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 83% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 61% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | n/a (cần ≥ 2 người / cặp) | Mức nhiễu sàn, engine khó tốt hơn mức này |

**So với nhãn nháp (Claude), 12 ca khó FITJ-2** (12 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 11.6 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | +2.8 | Dương: engine chấm cao hơn người |
| Spearman | 0.54 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 33% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 42% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 3/4 (75%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | n/a (cần ≥ 2 người / cặp) | Mức nhiễu sàn, engine khó tốt hơn mức này |

**So với nhãn người** (18 cặp)

| Chỉ số | Giá trị | Cách đọc |
|---|--:|---|
| MAE (điểm) | 8.4 | Engine lệch nhãn trung bình bao nhiêu điểm |
| Lệch có dấu (engine − nhãn) | -0.1 | Dương: engine chấm cao hơn người |
| Spearman | 0.92 | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |
| Trùng band (suy từ điểm) | 72% | Cùng STRONG / MODERATE / STRETCH / MISMATCH |
| Trùng band (band hiển thị) | 67% | Band trên báo cáo Fit, đã hạ bậc khi có blocker |
| Đúng thứ tự trong cùng JD | 18/18 (100%) | Hai CV cùng JD, nhãn chênh ≥ 10 điểm |
| Lệch giữa người chấm | 6.9 | Mức nhiễu sàn, engine khó tốt hơn mức này |

## So sánh cách chấm trên bản đóng băng (FITJ-3)

Cùng một bản bóc tách (0 nhiễu bóc tách), chỉ khác cách chấm từng yêu cầu: công thức (`--no-judge`) hay người phán AI (`--judge-model` / `--judge-temperature`, prompt `FITJUDGE-v1`, mỗi cặp gọi 3 lần lấy trung vị). Mỗi nhóm nhãn ghi "MAE | lệch có dấu (engine − nhãn, dương = chấm cao hơn) | Spearman". "Phán lỗi": số cặp người phán không chạy được, phải dùng công thức.

| Cấu hình | Người phán | Cặp | Phán lỗi | Người (18 cặp): MAE | Lệch | Spearman | Nháp F-17 (18): MAE | Lệch | Spearman | Nháp ca khó (12): MAE | Lệch | Spearman | Đổi mức so với công thức | Thời gian / cặp |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| theo .env | không (chỉ công thức) | 30/30 | 0 | 8.4 | -0.1 | 0.92 | 8.3 | +3.7 | 0.94 | 11.6 | +2.8 | 0.54 | — | 0 s |
| judge-gemini-3.1-pro-preview-t0 | gemini-3.1-pro-preview t0 | 30/30 | 0 | 11.0 | +8.1 | 0.92 | 14.6 | +11.8 | 0.94 | 16.1 | +14.6 | 0.60 | 69/230 | 16 s |
| judge-gemini-3.1-pro-preview-t0-lan2 | gemini-3.1-pro-preview t0 | 30/30 | 1 | 11.0 | +8.1 | 0.92 | 14.6 | +11.8 | 0.94 | 15.6 | +14.1 | 0.60 | 66/230 | 17 s |
| judge-gemini-3.8-flash-t0 | gemini-3.8-flash t0 | 30/30 | 0 | 10.8 | +6.1 | 0.91 | 14.7 | +9.9 | 0.95 | 17.4 | +16.1 | 0.69 | 67/230 | 5 s |
| judge-gemini-3.8-flash-t0-lan2 | gemini-3.8-flash t0 | 30/30 | 0 | 10.8 | +6.1 | 0.91 | 14.7 | +9.9 | 0.95 | 17.4 | +16.1 | 0.69 | 68/230 | 6 s |
| judge-gemini-3.8-flash-t0-lan3 | gemini-3.8-flash t0 | 30/30 | 0 | 11.8 | +7.1 | 0.91 | 15.7 | +10.9 | 0.95 | 17.4 | +16.1 | 0.69 | 68/230 | 8 s |

**Gộp theo cấu hình người phán** (chỉ các lần chạy bằng engine hiện tại). MAE là trung bình các lần chạy (thấp – cao).

| Người phán | Số lần chạy | Người (18 cặp): MAE TB (thấp – cao) | Nháp F-17 (18): MAE TB (thấp – cao) | Nháp ca khó (12): MAE TB (thấp – cao) | Lệch giữa các lần chạy (điểm / cặp) | Khác band giữa các lần |
|---|--:|--:|--:|--:|--:|--:|
| không (chỉ công thức) | 1 | 8.4 (8.4 – 8.4) | 8.3 (8.3 – 8.3) | 11.6 (11.6 – 11.6) | — (cần ≥ 2 lần) | — |
| gemini-3.1-pro-preview t0 | 2 | 11.0 (11.0 – 11.0) | 14.6 (14.6 – 14.6) | 15.8 (15.6 – 16.1) | 0.2 | 0/30 |
| gemini-3.8-flash t0 | 3 | 11.2 (10.8 – 11.8) | 15.0 (14.7 – 15.7) | 17.4 (17.4 – 17.4) | 0.4 | 0/90 |

## Theo từng yêu cầu JD (FITJ-2)

Chưa có nhãn theo yêu cầu. Xuất phiếu bằng `-- --export-requirement-sheet` (cần bản đóng băng), nhờ người chấm điền mức `DU / MOT_PHAN / CHUYEN_DOI / KHONG_CO / KHONG_XET` cho từng yêu cầu, lưu thành `fit-calibration-requirement-ratings.csv` rồi chạy `-- --report`.

## So sánh cấu hình bóc tách (FITJ-1)

So với nhãn người. Cột "Rơi LEXICAL": số cặp có CV hoặc JD bóc tách lỗi, phải dùng bản dự phòng (thường do hết giờ chờ hoặc JSON bị cắt).

| Cấu hình | Model | Nhiệt độ | Cặp | Rơi LEXICAL | MAE | Lệch có dấu | Spearman | Trùng band hiển thị |
|---|---|--:|--:|--:|--:|--:|--:|--:|
| theo .env ⚠️ FIT-v2.8 | gemini-3.1-pro-preview | 0 | 30/30 | 0 | 8.4 | -0.1 | 0.92 | 67% |
| gemini-3.1-pro-preview-t0 ⚠️ FIT-v2.8 | gemini-3.1-pro-preview | 0 | 18/30 | 0 | 7.4 | +0.8 | 0.91 | 67% |
| gemini-3.1-pro-preview-t0-lan2 ⚠️ FIT-v2.8 | gemini-3.1-pro-preview | 0 | 18/30 | 0 | 7.4 | +0.8 | 0.91 | 67% |
| gemini-3.1-pro-preview-t1 ⚠️ FIT-v2.8 | gemini-3.1-pro-preview | 1 | 18/30 | 0 | 8.2 | -4.6 | 0.90 | 61% |
| gemini-3.8-flash-t0 ⚠️ FIT-v2.8 | gemini-3.8-flash | 0 | 18/30 | 0 | 7.6 | -0.8 | 0.91 | 67% |
| gemini-3.8-flash-t0-lan2 ⚠️ FIT-v2.8 | gemini-3.8-flash | 0 | 18/30 | 0 | 8.7 | -1.4 | 0.92 | 67% |
| gemini-3.8-flash-t0-lan3 ⚠️ FIT-v2.8 | gemini-3.8-flash | 0 | 18/30 | 1 | 10.4 | -2.8 | 0.88 | 61% |
| gemini-3.8-flash-t0.5 ⚠️ FIT-v2.8 | gemini-3.8-flash | 0.5 | 18/30 | 0 | 7.8 | -1.1 | 0.89 | 72% |
| gemini-3.8-flash-t0.5-lan2 ⚠️ FIT-v2.8 | gemini-3.8-flash | 0.5 | 18/30 | 1 | 9.6 | -2.0 | 0.85 | 67% |
| gemini-3.8-flash-t0.5-lan3 ⚠️ FIT-v2.8 | gemini-3.8-flash | 0.5 | 18/30 | 0 | 7.2 | -0.6 | 0.92 | 67% |
| gemini-3.8-flash-t1 ⚠️ FIT-v2.8 | gemini-3.8-flash | 1 | 18/30 | 0 | 7.0 | -3.1 | 0.90 | 61% |
| gemini-3.8-flash-t1-lan2 ⚠️ FIT-v2.8 | gemini-3.8-flash | 1 | 18/30 | 1 | 10.5 | -2.6 | 0.83 | 61% |

**Gộp theo cấu hình.** "Lệch giữa các lần chạy": trung bình |điểm lần A − điểm lần B| của cùng một cặp, mọi cặp lần chạy cùng cấu hình; là mức nhiễu của chính việc bóc tách. Hai cấu hình chênh MAE ít hơn mức này thì chưa nói được cấu hình nào tốt hơn. "Thời gian / cặp": khoảng cách trung bình giữa hai cặp liên tiếp (gồm bóc tách CV và chấm Fit), các lần chạy song song nên chỉ để so tương đối.

| Model | Nhiệt độ | Số lần chạy | MAE TB (thấp – cao) | Rơi LEXICAL | Lệch giữa các lần chạy (điểm / cặp) | Khác band giữa các lần | Thời gian / cặp |
|---|--:|--:|--:|--:|--:|--:|--:|
| gemini-3.1-pro-preview | 0 | 3 | 7.7 (7.4 – 8.4) | 0/66 | 0.7 | 0/54 | 31 s |
| gemini-3.1-pro-preview | 1 | 1 | 8.2 (8.2 – 8.2) | 0/18 | — (cần ≥ 2 lần) | — | 32 s |
| gemini-3.8-flash | 0 | 3 | 8.9 (7.6 – 10.4) | 1/54 | 4.5 | 6/54 | 11 s |
| gemini-3.8-flash | 0.5 | 3 | 8.2 (7.2 – 9.6) | 1/54 | 3.4 | 6/54 | 11 s |
| gemini-3.8-flash | 1 | 2 | 8.8 (7.0 – 10.5) | 1/36 | 6.1 | 4/18 | 11 s |

## Từng cặp

| Cặp | JD | Loại | Nhãn nháp | Nhãn người (TB) | AI: điểm / band | Bóc tách | LEXICAL: điểm / band | Đóng băng: điểm / band | Đóng băng judge-gemini-3.1-pro-preview-t0 | Đóng băng judge-gemini-3.1-pro-preview-t0-lan2 | Đóng băng judge-gemini-3.8-flash-t0 | Đóng băng judge-gemini-3.8-flash-t0-lan2 | Đóng băng judge-gemini-3.8-flash-t0-lan3 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| FC01 | JD-FE-J | STRONG_MATCH | 85 STRONG | 97 STRONG | 86 STRONG | JD AI / CV AI | 68 MODERATE | 86 STRONG | 95 STRONG | 95 STRONG | 95 STRONG | 95 STRONG | 95 STRONG |
| FC02 | JD-FE-J | TRANSFERABLE | 58 MODERATE | 49 STRETCH | 79 STRONG | JD AI / CV AI | 59 MODERATE | 79 STRONG | 80 STRONG | 80 STRONG | 80 STRONG | 80 STRONG | 80 STRONG |
| FC03 | JD-FE-J | SKILL_STUFFING | 28 MISMATCH | 28 MISMATCH | 27 MISMATCH (blocker) | JD AI / CV AI | 32 MISMATCH | 27 MISMATCH (blocker) | 42 MISMATCH | 42 MISMATCH | 33 MISMATCH | 33 MISMATCH | 42 MISMATCH |
| FC04 | JD-FE-S | STRONG_MATCH | 90 STRONG | 98 STRONG | 93 STRONG | JD AI / CV AI | 61 MODERATE | 93 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG |
| FC05 | JD-FE-S | UNDER_SENIORITY | 45 STRETCH | 47 STRETCH | 65 MODERATE | JD AI / CV AI | 50 MISMATCH | 65 MODERATE | 86 STRONG | 86 STRONG | 86 STRONG | 86 STRONG | 86 STRONG |
| FC06 | JD-FE-S | CROSS_ROLE | 22 MISMATCH | 14 MISMATCH | 10 MISMATCH (blocker) | JD AI / CV AI | 10 MISMATCH | 10 MISMATCH (blocker) | 11 MISMATCH | 11 MISMATCH | 11 MISMATCH | 11 MISMATCH | 11 MISMATCH |
| FC07 | JD-BE-J | STRONG_MATCH | 88 STRONG | 97 STRONG | 99 STRONG | JD AI / CV AI | 67 MODERATE | 99 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG |
| FC08 | JD-BE-J | TRANSFERABLE | 55 MODERATE | 53 STRETCH | 61 STRETCH (blocker) | JD AI / CV AI | 48 MISMATCH | 61 STRETCH (blocker) | 78 STRONG | 78 STRONG | 78 STRONG | 78 STRONG | 78 STRONG |
| FC09 | JD-BE-J | CROSS_ROLE | 35 STRETCH | 35 STRETCH | 48 MISMATCH (blocker) | JD AI / CV AI | 46 MISMATCH | 48 MISMATCH (blocker) | 55 STRETCH | 55 STRETCH | 55 STRETCH | 55 STRETCH | 64 STRETCH |
| FC10 | JD-BE-S | STRONG_MATCH | 92 STRONG | 98 STRONG | 90 STRONG | JD AI / CV AI | 67 MODERATE | 90 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG |
| FC11 | JD-BE-S | TRANSFERABLE | 52 STRETCH | 60 MODERATE | 52 MISMATCH (blocker) | JD AI / CV AI | 48 MISMATCH | 52 MISMATCH (blocker) | 83 STRONG | 83 STRONG | 75 MODERATE | 75 MODERATE | 75 MODERATE |
| FC12 | JD-BE-S | MISMATCH | 15 MISMATCH | 22 MISMATCH | 15 MISMATCH (blocker) | JD AI / CV AI | 17 MISMATCH | 15 MISMATCH (blocker) | 24 MISMATCH | 24 MISMATCH | 24 MISMATCH | 24 MISMATCH | 24 MISMATCH |
| FC13 | JD-QA-J | STRONG_MATCH | 88 STRONG | 97 STRONG | 94 STRONG | JD AI / CV AI | 65 MODERATE | 94 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG |
| FC14 | JD-QA-J | MISMATCH | 25 MISMATCH | 19 MISMATCH | 12 MISMATCH (blocker) | JD AI / CV AI | 15 MISMATCH | 12 MISMATCH (blocker) | 21 MISMATCH | 21 MISMATCH | 10 MISMATCH | 10 MISMATCH | 10 MISMATCH |
| FC15 | JD-QA-J | CROSS_ROLE | 42 STRETCH | 51 STRETCH | 29 MISMATCH (blocker) | JD AI / CV AI | 17 MISMATCH | 29 MISMATCH (blocker) | 37 MISMATCH | 37 MISMATCH | 30 MISMATCH | 30 MISMATCH | 30 MISMATCH |
| FC16 | JD-QA-S | STRONG_MATCH | 88 STRONG | 98 STRONG | 97 STRONG | JD AI / CV AI | 58 MODERATE | 97 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG | 100 STRONG |
| FC17 | JD-QA-S | UNDER_SENIORITY | 32 MISMATCH | 34 MISMATCH | 31 MISMATCH (blocker) | JD AI / CV AI | 28 MISMATCH | 31 MISMATCH (blocker) | 27 MISMATCH | 27 MISMATCH | 27 MISMATCH | 27 MISMATCH | 27 MISMATCH |
| FC18 | JD-QA-S | TRANSFERABLE | 55 MODERATE | 71 MODERATE | 73 STRETCH (blocker) | JD AI / CV AI | 47 MISMATCH | 73 STRETCH (blocker) | 69 STRETCH | 69 STRETCH | 69 STRETCH | 69 STRETCH | 69 STRETCH |
| FC19 | JD-FE-J | TRANSFERABLE | 55 MODERATE | — | 77 STRONG | JD AI / CV AI | 58 MODERATE | 77 STRONG | 78 STRONG | 78 STRONG | 78 STRONG | 78 STRONG | 78 STRONG |
| FC20 | JD-FE-J | UNDER_SENIORITY | 60 MODERATE | — | 62 STRETCH (blocker) | JD AI / CV AI | 56 STRETCH | 62 STRETCH (blocker) | 59 STRETCH | 59 STRETCH | 80 STRONG | 80 STRONG | 80 STRONG |
| FC21 | JD-FE-S | TRANSFERABLE | 55 MODERATE | — | 62 MODERATE | JD AI / CV AI | 42 MISMATCH | 62 MODERATE | 68 MODERATE | 62 MODERATE (phán lỗi) | 65 MODERATE | 65 MODERATE | 65 MODERATE |
| FC22 | JD-FE-S | UNDER_SENIORITY | 48 STRETCH | — | 62 MODERATE | JD AI / CV AI | 51 MISMATCH | 62 MODERATE | 81 STRONG | 81 STRONG | 81 STRONG | 81 STRONG | 81 STRONG |
| FC23 | JD-BE-J | TRANSFERABLE | 58 MODERATE | — | 50 MISMATCH (blocker) | JD AI / CV AI | 40 MISMATCH | 50 MISMATCH (blocker) | 92 STRONG | 92 STRONG | 92 STRONG | 92 STRONG | 92 STRONG |
| FC24 | JD-BE-J | SKILL_STUFFING | 30 MISMATCH | — | 36 MISMATCH (blocker) | JD AI / CV AI | 43 MISMATCH | 36 MISMATCH (blocker) | 71 STRETCH | 71 STRETCH | 71 STRETCH | 71 STRETCH | 71 STRETCH |
| FC25 | JD-BE-S | TRANSFERABLE | 78 STRONG | — | 76 STRONG | JD AI / CV AI | 56 STRETCH | 76 STRONG | 82 STRONG | 82 STRONG | 82 STRONG | 82 STRONG | 82 STRONG |
| FC26 | JD-BE-S | UNDER_SENIORITY | 42 STRETCH | — | 47 MISMATCH (blocker) | JD AI / CV AI | 48 MISMATCH | 47 MISMATCH (blocker) | 56 STRETCH | 56 STRETCH | 56 STRETCH | 56 STRETCH | 56 STRETCH |
| FC27 | JD-QA-J | TRANSFERABLE | 52 STRETCH | — | 33 MISMATCH (blocker) | JD AI / CV AI | 30 MISMATCH | 33 MISMATCH (blocker) | 44 MISMATCH | 44 MISMATCH | 44 MISMATCH | 44 MISMATCH | 44 MISMATCH |
| FC28 | JD-QA-J | CROSS_ROLE | 35 STRETCH | — | 55 STRETCH (blocker) | JD AI / CV AI | 34 MISMATCH | 55 STRETCH (blocker) | 48 MISMATCH | 48 MISMATCH | 48 MISMATCH | 48 MISMATCH | 48 MISMATCH |
| FC29 | JD-QA-S | TRANSFERABLE | 72 MODERATE | — | 48 MISMATCH (blocker) | JD AI / CV AI | 28 MISMATCH | 48 MISMATCH (blocker) | 79 STRONG | 79 STRONG | 79 STRONG | 79 STRONG | 79 STRONG |
| FC30 | JD-QA-S | SKILL_STUFFING | 30 MISMATCH | — | 40 MISMATCH (blocker) | JD AI / CV AI | 32 MISMATCH | 40 MISMATCH (blocker) | 32 MISMATCH | 32 MISMATCH | 32 MISMATCH | 32 MISMATCH | 32 MISMATCH |

## Lý do của nhãn nháp

- **FC01** (85): 1,5 năm React + TypeScript + Redux trong dự án thật, có responsive và Jest: đủ MUST, gần đủ NICE.
- **FC02** (58): 1 năm frontend bằng Vue.js: JavaScript, HTML/CSS, Git đủ; React chưa có nhưng chuyển được nhanh.
- **FC03** (28): Mới tốt nghiệp, mục Kỹ năng liệt kê React / TS / Redux nhưng kinh nghiệm duy nhất là đồ án Java desktop.
- **FC04** (90): 7 năm frontend, 5 năm React + TS, Redux/Zustand, Jest + RTL, Next.js, dẫn nhóm, có fintech.
- **FC05** (45): Kỹ năng React + TS + Redux + Jest đúng, nhưng chỉ 2 năm kinh nghiệm, chưa mentoring: thiếu thâm niên rõ.
- **FC06** (22): Backend Java 7 năm, frontend chỉ jQuery cũ; không React / TS / test frontend.
- **FC07** (88): 1,5 năm Node.js + Express + MongoDB cho thương mại điện tử, có Jest, Docker, Redis.
- **FC08** (55): Backend 1 năm bằng Java Spring Boot + MySQL, REST, Git: nền tảng đúng, khác ngôn ngữ (thiếu Node / Express).
- **FC09** (35): Frontend React 1 năm, Node.js chỉ ở dự án cá nhân nhỏ; có Git, JS, biết gọi REST.
- **FC10** (92): 8 năm Java Spring Boot, microservices ngân hàng, Kafka, PostgreSQL, system design, Kubernetes, mentoring.
- **FC11** (52): 6 năm backend microservices + RabbitMQ + PostgreSQL + AWS, nhưng bằng Node.js, không Java / Spring; thương mại điện tử.
- **FC12** (15): Sinh viên mới tốt nghiệp, Java + Spring Boot ở đồ án, không microservices / Kafka / kinh nghiệm đi làm.
- **FC13** (88): 1,5 năm tester thủ công, thiết kế test case, Postman, Jira, SQL, ISTQB, Scrum; lĩnh vực y tế.
- **FC14** (25): Mới tốt nghiệp, chưa đi làm kiểm thử; chỉ có unit test trong đồ án và liệt kê Jira.
- **FC15** (42): Frontend dev có viết test E2E bằng Cypress và dùng Postman, nhưng không có kinh nghiệm thiết kế test case / Jira / SQL.
- **FC16** (88): 6 năm kiểm thử (4 năm automation Selenium Java), API automation, Jenkins, JMeter, dẫn nhóm, logistics.
- **FC17** (32): 4 năm kiểm thử thủ công, Postman; Selenium chỉ mới học khoá online; không CI/CD, không JMeter.
- **FC18** (55): 3 năm automation Cypress + JavaScript, API test, GitHub Actions; thiếu JMeter, thâm niên hơi thiếu, chưa dẫn nhóm.
- **FC19** (55): 1,5 năm Angular + TypeScript, có unit test, responsive, Git: nền frontend chắc nhưng chưa dùng React (MUST chính).
- **FC20** (60): Thực tập 6 tháng làm React thật + 2 dự án cá nhân React: đúng stack nhưng chưa đủ 1 năm; vị trí Junior nên vẫn đáng mời.
- **FC21** (55): 6 năm frontend Angular + TypeScript, NgRx, test, dẫn nhóm, ngân hàng: rất mạnh nhưng React chỉ là dự án phụ, thiếu 3 năm React bắt buộc.
- **FC22** (48): 8 năm làm web nhưng 6 năm PHP fullstack, React + TypeScript mới 2 năm; có dẫn nhóm (PHP): thiếu thâm niên frontend / React.
- **FC23** (58): 1,5 năm backend Python Django REST, PostgreSQL, Docker, Redis, pytest, thương mại điện tử: nền tốt, khác ngôn ngữ (thiếu Node / Express).
- **FC24** (30): Học bootcamp 3 tháng, một dự án API todo bằng Express; mục Kỹ năng liệt kê cả Kubernetes, microservices, GraphQL; chưa đi làm.
- **FC25** (78): 6 năm Kotlin + Spring Boot microservices, Kafka, PostgreSQL, Kubernetes: cùng nền JVM / Spring, chuyển sang Java gần như ngay; thiếu ngân hàng.
- **FC26** (42): 3 năm Java Spring Boot microservices + RabbitMQ nhưng dùng MySQL, chưa system design / hướng dẫn: đúng hướng, thiếu thâm niên cho Senior.
- **FC27** (52): 1,5 năm tester game mobile: thiết kế test case, kiểm thử hồi quy, báo lỗi trên Trello; chưa kiểm thử API, chưa dùng SQL / Jira.
- **FC28** (35): 2 năm Data Analyst: SQL rất tốt, dùng Jira, có tham gia UAT báo cáo; chưa làm tester, chưa thiết kế test case, chưa kiểm thử API.
- **FC29** (72): 5 năm automation Playwright + TypeScript, API automation, GitLab CI, kiểm thử hiệu năng bằng k6, dẫn nhóm 3 người: đủ năng lực, công cụ khác JD.
- **FC30** (30): 4 năm kiểm thử thủ công; automation chỉ là ghi lại thao tác bằng Selenium IDE; mục Kỹ năng liệt kê Cypress, JMeter, Jenkins, Appium.

## AI so với LEXICAL

30 cặp có cả hai. Điểm TB: AI 57.0, LEXICAL 44.0; Spearman giữa hai bản: 0.93.
