# Học trọng số FitPolicy (FITJ-5)

> File sinh tự động bởi `npm run metrics:fit-learn-weights`. Không sửa tay.

Đầu vào: `docs/metrics/fit-calibration-engine-inputs.json` (30 cặp, engine `FIT-v3.0`, phán quyết của người phán `gemini-3.8-flash` nhiệt độ 0, lưu 2026-12-23). Học 0 token, không gọi AI: chạy `FitEngine.compute` thật với từng bộ trọng số thử.

**Đọc trước khi dùng số:**
- Nhãn: 18 cặp F-17 có nhãn **người** (trung bình 2 người chấm, hai người lệch nhau 6,9 điểm); 12 ca khó FITJ-2 chỉ có nhãn **nháp do Claude soạn**. Học trên tập ALL là học theo cả ý của Claude.
- Bộ dữ liệu nhỏ và nhân tạo. Đề xuất bên dưới **chỉ để chạy thử quy trình**, không publish.
- "Kiểm chéo bỏ-một-JD": học trên 5 JD, chấm JD thứ 6 chưa thấy, lặp 6 lần. Đây là số đáng tin; "trên tập học" luôn đẹp hơn vì đã khớp chính các cặp đó.
- Ràng buộc: trọng số dương, MUST > NICE, tổng nhóm = 1, khớp đúng ≥ cha/con ≥ liên quan, thấp hơn 2 bậc ≤ thấp hơn 1 bậc, DU ≥ MOT_PHAN ≥ CHUYEN_DOI. Phạt đi xa policy hiện tại: đổi hết khoảng của một tham số tốn 1 điểm MAE (λ = 1).

## So sánh các cách chấm (dự đoán ngoài tập học)

Các dòng F0 / J0 không học gì nên số của chúng đã là ngoài tập học. Các dòng còn lại là kiểm chéo bỏ-một-JD; cột cuối là MAE khi chấm lại chính tập học (để thấy độ "học tủ").

| Cách | Học trên | Người (18): MAE | Lệch | Spearman | Ca khó (12, nháp): MAE | Lệch | Spearman | Cả 30: MAE | Trùng band hiển thị | MAE trên tập học |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|
| F0 Công thức, policy hiện tại (v1) | — | 8.4 | -0.1 | 0.92 | 11.6 | +2.8 | 0.54 | 9.7 | 57% | — |
| F1 Công thức, học trọng số có sẵn | HUMAN | 8.2 | +0.6 | 0.92 | 11.2 | +3.0 | 0.55 | 9.4 | 60% | 9.3 |
| F1 Công thức, học trọng số có sẵn **← chọn** | ALL | 8.4 | -0.6 | 0.91 | 10.3 | +1.3 | 0.56 | 9.2 | 60% | 8.7 |
| F2 Công thức + MUST yếu nhất | HUMAN | 8.3 | +0.2 | 0.92 | 10.9 | +2.3 | 0.55 | 9.3 | 60% | 9.3 |
| F2 Công thức + MUST yếu nhất | ALL | 9.2 | -1.3 | 0.89 | 10.9 | +0.6 | 0.57 | 9.9 | 60% | 8.7 |
| J0 Người phán, policy hiện tại | — | 11.8 | +7.1 | 0.91 | 17.4 | +16.1 | 0.69 | 14.1 | 57% | — |
| J1 Người phán, học trọng số + m từng mức | HUMAN | 13.3 | +1.5 | 0.87 | 16.5 | +3.3 | 0.46 | 14.6 | 47% | 11.1 |
| J1 Người phán, học trọng số + m từng mức | ALL | 11.9 | +0.9 | 0.86 | 11.7 | +4.8 | 0.75 | 11.8 | 67% | 10.2 |
| J2 Người phán + MUST yếu nhất | HUMAN | 14.0 | -1.2 | 0.86 | 19.6 | -1.4 | 0.41 | 16.2 | 40% | 10.8 |
| J2 Người phán + MUST yếu nhất | ALL | 13.0 | -1.6 | 0.89 | 16.5 | -0.2 | 0.57 | 14.4 | 50% | 10.0 |

## Trọng số học được (học trên tập ALL)

| Tham số | Hiện tại | F1 | F2 | J1 | J2 | Khoảng qua 6 lần kiểm chéo (F1) |
|---|--:|--:|--:|--:|--:|---|
| `groupWeights.must` | 0.70 | 0.70 | 0.70 | 0.70 | 0.70 | 0.70 – 0.70 |
| `groupWeights.domain` | 0.10 | 0.15 | 0.15 | 0.15 | 0.10 | 0.15 – 0.15 |
| `matchStrength.HIERARCHY` | 0.70 | 0.70 | 0.70 | · | · | 0.70 – 0.70 |
| `matchStrength.RELATED` | 0.45 | 0.15 | 0.15 | · | · | 0.15 – 0.45 |
| `seniorityFactor.below1` | 0.90 | 0.90 | 0.90 | 0.90 | 0.90 | 0.90 – 0.90 |
| `seniorityFactor.below2OrMore` | 0.75 | 0.75 | 0.75 | 0.75 | 0.75 | 0.75 – 0.75 |
| `plusBonusMax` | 5.00 | 5.00 | 5.00 | 5.00 | 4.00 | 5.00 – 7.00 |
| `mustWeakestWeight` | 0.00 | · | 0.00 | · | 0.15 | — |
| `judgeLevelMatch.DU` | 1.00 | · | · | 0.90 | 0.95 | — |
| `judgeLevelMatch.MOT_PHAN` | 0.60 | · | · | 0.35 | 0.40 | — |
| `judgeLevelMatch.CHUYEN_DOI` | 0.45 | · | · | 0.30 | 0.35 | — |
| `groupWeights.nice` (= 1 − must − domain) | 0.20 | 0.15 | 0.15 | 0.15 | 0.20 | — |
| `blockerMode` | DOWNGRADE_BAND | NONE | NONE | NONE | NONE | NONE, NONE, NONE, NONE, NONE, NONE |

"·" = cách đó không học tham số này (giữ giá trị hiện tại). Khoảng qua các lần kiểm chéo rộng nghĩa là tham số đó chưa được dữ liệu xác định chắc.

## Luật blocker

Cùng điểm, chỉ khác blocker có hạ band hay không: tỉ lệ band hiển thị trùng band suy từ nhãn. Cột "Có blocker" đếm số cặp bị gắn cờ blocker (cờ vẫn hiện ở cả hai chế độ, chỉ khác có hạ band không).

| Cách | Có blocker | Người (18): hạ band | Người (18): không hạ | Cả 30: hạ band | Cả 30: không hạ |
|---|--:|--:|--:|--:|--:|
| F0 | 18/30 | 67% | 72% | 57% | 57% |
| F1 (ALL, trên tập học) | 18/30 | 67% | 72% | 53% | 60% |

## Từng cặp

| Cặp | Nhãn | Nguồn nhãn | F0 | F1 (kiểm chéo) | Lệch F0 | Lệch F1 |
|---|--:|---|--:|--:|--:|--:|
| FC01 | 97 STRONG | người | 86 STRONG | 81 STRONG | -10.5 | -15.5 |
| FC02 | 49 STRETCH | người | 79 STRONG | 78 STRONG | +30.5 | +29.5 |
| FC03 | 28 MISMATCH | người | 27 MISMATCH | 29 MISMATCH | -0.5 | +1.5 |
| FC04 | 98 STRONG | người | 93 STRONG | 95 STRONG | -4.5 | -2.5 |
| FC05 | 47 STRETCH | người | 65 MODERATE | 65 MODERATE | +18.5 | +18.5 |
| FC06 | 14 MISMATCH | người | 10 MISMATCH | 15 MISMATCH | -3.5 | +1.5 |
| FC07 | 97 STRONG | người | 99 STRONG | 99 STRONG | +2.0 | +2.0 |
| FC08 | 53 STRETCH | người | 61 STRETCH | 57 MODERATE | +8.5 | +4.5 |
| FC09 | 35 STRETCH | người | 48 MISMATCH | 48 STRETCH | +13.0 | +13.0 |
| FC10 | 98 STRONG | người | 90 STRONG | 91 STRONG | -7.5 | -6.5 |
| FC11 | 60 MODERATE | người | 52 MISMATCH | 49 STRETCH | -8.0 | -11.0 |
| FC12 | 22 MISMATCH | người | 15 MISMATCH | 15 MISMATCH | -6.5 | -6.5 |
| FC13 | 97 STRONG | người | 94 STRONG | 95 STRONG | -3.0 | -2.0 |
| FC14 | 19 MISMATCH | người | 12 MISMATCH | 14 MISMATCH | -7.0 | -5.0 |
| FC15 | 51 STRETCH | người | 29 MISMATCH | 27 MISMATCH | -22.0 | -24.0 |
| FC16 | 98 STRONG | người | 97 STRONG | 97 STRONG | -1.0 | -1.0 |
| FC17 | 34 MISMATCH | người | 31 MISMATCH | 29 MISMATCH | -2.5 | -4.5 |
| FC18 | 71 MODERATE | người | 73 STRETCH | 69 MODERATE | +2.0 | -2.0 |
| FC19 | 55 MODERATE | nháp | 77 STRONG | 72 MODERATE | +22.0 | +17.0 |
| FC20 | 60 MODERATE | nháp | 62 STRETCH | 58 MODERATE | +2.0 | -2.0 |
| FC21 | 55 MODERATE | nháp | 62 MODERATE | 64 MODERATE | +7.0 | +9.0 |
| FC22 | 48 STRETCH | nháp | 62 MODERATE | 59 MODERATE | +14.0 | +11.0 |
| FC23 | 58 MODERATE | nháp | 50 MISMATCH | 53 STRETCH | -8.0 | -5.0 |
| FC24 | 30 MISMATCH | nháp | 36 MISMATCH | 37 STRETCH | +6.0 | +7.0 |
| FC25 | 78 STRONG | nháp | 76 STRONG | 72 MODERATE | -2.0 | -6.0 |
| FC26 | 42 STRETCH | nháp | 47 MISMATCH | 42 STRETCH | +5.0 | +0.0 |
| FC27 | 52 STRETCH | nháp | 33 MISMATCH | 32 MISMATCH | -19.0 | -20.0 |
| FC28 | 35 STRETCH | nháp | 55 STRETCH | 53 STRETCH | +20.0 | +18.0 |
| FC29 | 72 MODERATE | nháp | 48 MISMATCH | 51 STRETCH | -24.0 | -21.0 |
| FC30 | 30 MISMATCH | nháp | 40 MISMATCH | 38 STRETCH | +10.0 | +8.0 |

## Đề xuất

Không cách học nào tốt hơn policy hiện tại quá 1 điểm MAE kiểm chéo (tốt nhất: F1, 9.2 so với 9.7). Giữ policy hiện tại; `docs/metrics/fit-policy-proposal.json` vẫn ghi kết quả để tham khảo (`recommended: false`).

Dữ liệu nhân tạo: **không publish**. Cần nhãn người trên CV thật (và nhãn người cho ca khó) rồi chạy lại.

