# `docs/` – Mục lục tài liệu

**Thư mục này để làm gì:** chứa toàn bộ tài liệu thiết kế, kế hoạch, vận hành và hợp đồng API của dự án. Code không đọc các file ở đây (trừ test hợp đồng đọc `openapi-auth-profile.json`).

## Bắt đầu từ đâu?

| Bạn cần | Đọc file |
|---|---|
| Dự án làm những gì (phạm vi đã duyệt) | [pham-vi-du-an.md](pham-vi-du-an.md) |
| Tiến độ, việc tiếp theo | [ke-hoach-phase-checklist.md](ke-hoach-phase-checklist.md) |
| Quy ước đặt tên file, viết model, seed | [backend-pattern.md](backend-pattern.md) |
| Quy trình nhánh / commit | [git-workflow.md](git-workflow.md) |
| Thế nào là "xong" một task | [dinh-nghia-hoan-thanh-dod.md](dinh-nghia-hoan-thanh-dod.md) |
| **Đọc code theo luồng: tài liệu chính, người mới bắt đầu ở đây** (`PROJECT_MAP.md` ở thư mục gốc đã đóng băng từ 14/12/2026) | [huong-dan-doc-code-theo-luong.md](huong-dan-doc-code-theo-luong.md) |
| Kiến trúc hiện tại + sơ đồ luồng | [architecture/architecture.md](architecture/architecture.md) |
| Cấu trúc các bảng MongoDB | [architecture/data_model.md](architecture/data_model.md) |
| Danh sách API | [openapi.yaml](openapi.yaml) |

## Toàn bộ tài liệu

### Kế hoạch & phạm vi
| File | Nội dung |
|---|---|
| [pham-vi-du-an.md](pham-vi-du-an.md) | Phạm vi chức năng đã được người hướng dẫn duyệt (13/10/2026). |
| [danh-sach-so-do-bao-cao-datn.md](danh-sach-so-do-bao-cao-datn.md) | Danh sách ~58 sơ đồ cần vẽ cho báo cáo ĐATN (theo nghiệp vụ, 22/12/2026): tác nhân, phần loại bỏ, sơ đồ theo chương, bảng chênh lệch nghiệp vụ ↔ code. Mã PlantUML + ảnh đã vẽ: [so-do-bao-cao/](so-do-bao-cao/README.md). |
| [ke-hoach-phase-checklist.md](ke-hoach-phase-checklist.md) | Checklist tiến độ theo phase (P−1 … P6) + nhật ký cập nhật. **Nguồn chính thức về tiến độ.** |
| [redesign-hybrid-ai-architecture.md](redesign-hybrid-ai-architecture.md) | Thiết kế tổng thể v2.1 (rất dài, ~1800 dòng). |
| [danh-gia-de-xuat-vs-hien-trang.md](danh-gia-de-xuat-vs-hien-trang.md) | So sánh đề xuất đề tài ↔ hiện trạng ↔ thiết kế v2, các quyết định R1/R2. |
| [dinh-nghia-hoan-thanh-dod.md](dinh-nghia-hoan-thanh-dod.md) | Định nghĩa "Hoàn thành" (Definition of Done). |

### Kiến trúc (`architecture/`)
| File | Nội dung |
|---|---|
| [architecture/architecture.md](architecture/architecture.md) | Kiến trúc hiện tại, sơ đồ luồng hội thoại. |
| [architecture/data_model.md](architecture/data_model.md) | Schema MongoDB. |
| [architecture/kien-truc-tong-quan-ban-dau.md](architecture/kien-truc-tong-quan-ban-dau.md) | Phác thảo kiến trúc lúc khởi động dự án (đã cũ, giữ để tham khảo). |
| [architecture/adrs/](architecture/adrs/) | Các quyết định kiến trúc (ADR), đánh số 001 → 006: AI provider, state machine, luồng Outbox, chọn MongoDB, chọn Express, giữ AI chấm một lần cuối buổi (006, đã chấp thuận 15/12/2026). |

### Quy ước làm việc
| File | Nội dung |
|---|---|
| [nhat-ky-cai-tien-sau-danh-gia.md](nhat-ky-cai-tien-sau-danh-gia.md) | Nhật ký từng vấn đề sửa theo báo cáo đánh giá 25/11/2026: đổi gì, ở file/dòng nào, luồng mới, câu hội đồng có thể hỏi. |
| [huong-dan-doc-code-theo-luong.md](huong-dan-doc-code-theo-luong.md) | Hướng dẫn đọc code theo luồng: thứ tự đọc cho người mới, chuỗi gọi file → hàm của từng chức năng, công thức Fit / độ phủ / đổi độ khó, hỏi lại / lạc đề / câu kết, phòng gọi video, "muốn sửa X thì vào đâu", nhật ký dọn code 25/11. **Tài liệu chính** (chốt 14/12/2026). |
| [backend-pattern.md](backend-pattern.md) | Quy ước đặt tên & vị trí file (backend, test, frontend), cách viết model và seed. |
| [git-workflow.md](git-workflow.md) | Đặt tên nhánh, commit message, hook husky. |

### Thiết kế tính năng theo ticket
| File | Nội dung |
|---|---|
| [AIP-9-security-quality-implementation-design.md](AIP-9-security-quality-implementation-design.md) | AIP-9: thiết kế bảo mật & đảm bảo chất lượng. |
| [AIP-20-password-recovery.md](AIP-20-password-recovery.md) | AIP-20: quên / đổi mật khẩu. |
| [AIP-52-http-security-hardening.md](AIP-52-http-security-hardening.md) | AIP-52: tăng cường bảo mật HTTP. |
| [google-auth-antigravity-prompt.md](google-auth-antigravity-prompt.md) | Kế hoạch triển khai đăng nhập bằng Google. |

### Vận hành & bảo mật
| File | Nội dung |
|---|---|
| [runbooks.md](runbooks.md) | Sổ tay xử lý sự cố, backup, xoay vòng secret. |
| [security-runbook.md](security-runbook.md) | Quy trình vận hành bảo mật. |
| [data-retention.md](data-retention.md) | Bảo vệ và lưu trữ dữ liệu (AIP-54). |

### API
| File | Nội dung |
|---|---|
| [openapi.yaml](openapi.yaml) | Hợp đồng toàn bộ REST API. |
| [openapi-auth-profile.json](openapi-auth-profile.json) | Hợp đồng riêng cho auth/profile (test `tests/auth/openapi-auth-profile.contract.test.ts` đọc file này). |

### Số liệu (`metrics/`)
| File | Nội dung |
|---|---|
| [metrics/token-baseline.md](metrics/token-baseline.md) | Báo cáo token AI (`npm run metrics:token-baseline`). |
| [metrics/scoring-eval.md](metrics/scoring-eval.md) | Đánh giá độ ổn định và độ đúng của AI chấm điểm trên 40 câu trả lời mẫu, gồm bộ khó (`npm run metrics:scoring-eval`, C3 + F-09); kết quả thô ở `scoring-eval-results.json`. Nhãn mẫu do Claude soạn; nhãn người đưa vào `scoring-eval-human-ratings.csv`. |
| [metrics/scoring-eval-phieu-cham.md](metrics/scoring-eval-phieu-cham.md) | Phiếu chấm mù gửi người chấm (sinh bằng `--export-sheet`), kèm mẫu CSV `scoring-eval-human-ratings.template.csv` (F-09). |
| [metrics/fit-calibration.md](metrics/fit-calibration.md) | Hiệu chuẩn điểm Fit trên 30 cặp JD–CV mẫu (18 cặp F-17 + 12 ca khó FITJ-2), bóc tách bằng AI và LEXICAL (`npm run metrics:fit-calibration -- --set`); kết quả thô ở `fit-calibration-results.ai.json` (lần chạy theo `.env`, chạy lại sẽ ghi đè) / `.lexical.json`; mỗi cấu hình bóc tách thử bằng `--model` / `--temperature` (FITJ-1) có file riêng `fit-calibration-results.ai.<model>-t<nhiệt độ>[-<tag>].json`, báo cáo gộp ở mục "So sánh cấu hình bóc tách". Nhãn nháp do Claude soạn; nhãn người đưa vào `fit-calibration-human-ratings.csv`. |
| [metrics/fit-calibration-phieu-cham.md](metrics/fit-calibration-phieu-cham.md) | Phiếu chấm mù tổng điểm 30 cặp gửi người tuyển dụng (sinh bằng `--export-sheet`, 12 cặp FITJ-2 ghi "mới thêm"), kèm mẫu CSV `fit-calibration-human-ratings.template.csv` (F-17). |
| [metrics/fit-calibration-frozen-profiles.json](metrics/fit-calibration-frozen-profiles.json) | FITJ-2: hồ sơ JD / CV của bộ hiệu chuẩn đã bóc tách một lần (`--set --fresh --save-frozen`), nạp lại bằng `--frozen` để so cách chấm trên cùng đầu vào; kết quả ở `fit-calibration-results.frozen.json` (theo `.env`), FITJ-3 thử người phán ở `fit-calibration-results.frozen.judge-<model>-t<t>[-lan2].json`. |
| [metrics/fit-calibration-phieu-cham-yeu-cau.md](metrics/fit-calibration-phieu-cham-yeu-cau.md) | FITJ-2: phiếu chấm từng yêu cầu JD (`--export-requirement-sheet`), kèm mẫu CSV `fit-calibration-requirement-ratings.template.csv`; nhãn điền xong lưu thành `fit-calibration-requirement-ratings.csv`. |
| [metrics/fit-weights.md](metrics/fit-weights.md) | FITJ-5: học trọng số FitPolicy (`npm run metrics:fit-learn-weights`): so 6 cách chấm, kiểm chéo bỏ-một-JD, trọng số học được, luật blocker. Đầu vào `fit-calibration-engine-inputs.json` (sinh bằng `metrics:fit-calibration -- --frozen ... --save-inputs`); đề xuất bản vá ở `fit-policy-proposal.json` (dữ liệu nhân tạo, không publish). |
| [metrics/fit-calibration-pairs.example.json](metrics/fit-calibration-pairs.example.json) | Mẫu file cặp CV-JD cho chế độ cũ của script (cặp đã tải vào DB thật). |

### Lưu trữ (`archive/`)
| File | Nội dung |
|---|---|
| [archive/redesign-hybrid-ai-architecture-v1.md](archive/redesign-hybrid-ai-architecture-v1.md) | Bản thiết kế v1 (đã thay bằng v2.1). |

> Quy ước tên tài liệu: chữ thường, không dấu, nối bằng gạch ngang (`ten-tai-lieu.md`). Tài liệu theo ticket giữ tiền tố mã ticket (`AIP-20-...`).
