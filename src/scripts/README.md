# `src/scripts/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Script chạy tay: đo token, hiệu chỉnh điểm Fit, sửa dữ liệu, gỡ lỗi.

## Các file

| File | Tác dụng |
|---|---|
| [`apply-curated-question-bank.ts`](apply-curated-question-bank.ts) | `npm run db:apply-curated-bank`: áp ngân hàng câu hỏi biên soạn (C2) vào DB đang có, không xoá dữ liệu: câu template `Q-...` PUBLISHED → DRAFT, upsert câu `QC-...`. Mặc định chỉ xem trước, thêm `-- --apply` để ghi. |
| [`check-failed-ai-attempts.ts`](check-failed-ai-attempts.ts) | Script gỡ lỗi: in ra lần gọi AI và thao tác nền bị FAILED gần nhất. |
| [`fit-calibration-set.ts`](fit-calibration-set.ts) | Bộ dữ liệu hiệu chuẩn điểm Fit: 6 JD (FE / BE / QA × Junior / Senior), 18 cặp F-17 (đủ dải từ rất hợp đến lệch hẳn, đã có nhãn người) + 12 cặp khó FITJ-2 (đổi stack, thiếu thâm niên, nhồi từ khoá, đổi vai trò; chưa có nhãn người). **JD, CV và nhãn `draftScore` do Claude soạn, chưa phải nhãn người.** |
| [`fit-calibration-frozen.ts`](fit-calibration-frozen.ts) | FITJ-2: đóng băng bản bóc tách JD/CV của bộ hiệu chuẩn (lưu file JSON, id kỹ năng / role đổi thành mã) và nạp lại vào MongoDB tạm, để chấm Fit nhiều lần trên cùng đầu vào, 0 token bóc tách. |
| [`fit-calibration.ts`](fit-calibration.ts) | `npm run metrics:fit-calibration`: so điểm Fit với cặp CV–JD đã gán nhãn. `--set` (F-17) tự dựng MongoDB tạm, bóc tách các cặp mẫu (AI theo `.env`, hoặc `--lexical` 0 token), chấm Fit, ghi kết quả chạy tiếp được (`--fresh` chạy lại từ đầu), xuất `docs/metrics/fit-calibration.md`; `--model` / `--temperature` (FITJ-1) thử cấu hình bóc tách khác `.env`, ghi file kết quả riêng và bảng "So sánh cấu hình bóc tách"; `--save-frozen` (FITJ-2) đóng băng hồ sơ vừa bóc tách, `--frozen` chấm lại trên bản đóng băng (0 token bóc tách); `--report` chỉ dựng lại báo cáo; `--export-sheet` xuất phiếu chấm mù tổng điểm + mẫu CSV, `--export-requirement-sheet` (FITJ-2) xuất phiếu chấm từng yêu cầu. Tham số là file `.json` thì chạy chế độ cũ (cặp đã có trong DB thật). |
| [`fix-question-bank-wording.ts`](fix-question-bank-wording.ts) | `npm run db:fix-question-wording`: sửa câu seed bị lặp tên công nghệ (không xoá dữ liệu). |
| [`generate-project-map.ts`](generate-project-map.ts) | `npm run project-map:generate`: dựng sơ đồ luồng chức năng từ khai báo trong services/project-map/flows/ + dòng "Tác dụng" của từng file, kiểm tra file / hàm còn tồn tại rồi ghi project-map.generated.json. Thêm `--check` để chỉ kiểm tra file JSON có khớp code không (không ghi). |
| [`scoring-eval-agreement.ts`](scoring-eval-agreement.ts) | Hàm thuần đo đồng thuận (F-09): kappa trọng số bậc hai, ICC(2,1), Spearman, MAE, trung vị, cách đọc mức độ. Dùng cho mục "So với nhãn người" của báo cáo chấm điểm. |
| [`scoring-eval-set.ts`](scoring-eval-set.ts) | Bộ dữ liệu đánh giá chấm điểm: bộ cơ bản (C3) 5 buổi × 5 câu (tốt / một phần / yếu / lặp lại câu hỏi / chung chung) và bộ khó (F-09) 3 buổi × 5 câu (nhồi từ khoá, sai mà tự tin, lạc đề, đúng nhưng diễn đạt khác, trộn Anh–Việt, chèn lệnh). **Câu trả lời và khoảng điểm do Claude soạn, chưa phải nhãn người.** |
| [`scoring-eval.ts`](scoring-eval.ts) | `npm run metrics:scoring-eval`: chấm bộ dữ liệu trên bằng Gemini thật N lần (mặc định 3), cùng đường đi với production, ghi kết quả sau mỗi lần gọi (chạy tiếp được khi hết quota), xuất `docs/metrics/scoring-eval.md` (độ lệch chuẩn, tỉ lệ đúng khoảng, thứ hạng, chèn lệnh, token, so với nhãn người nếu có `scoring-eval-human-ratings.csv`). `--report` chỉ dựng lại báo cáo; `--export-sheet` xuất phiếu chấm mù cho người chấm; `--import-sheet <phiếu> --rater <tên>` đưa điểm trong phiếu đã chấm vào CSV; `--sessions H` chỉ chấm bộ khó; `--temperature X` thử nhiệt độ khác(ghi file riêng). |
| [`selection-experiment.ts`](selection-experiment.ts) | `npm run metrics:selection-experiment`: chạy thực nghiệm P6-B so sánh RANDOM / FIXED / ADAPTIVE trên ứng viên mô phỏng, ghi báo cáo `docs/metrics/selection-strategy-experiment.md` và số liệu thô `.json`. 0 token, không DB. `--candidates N --sessions N --repeats N` để chạy nhỏ hơn. |
| [`selection-experiment/`](selection-experiment/README.md) | Thư mục con: ứng viên mô phỏng, 3 chiến lược chọn câu, 5 chỉ số, bộ chạy + báo cáo của thực nghiệm P6-B. |
| [`token-baseline-format.ts`](token-baseline-format.ts) | Định dạng bảng token cho `npm run metrics:token-baseline` (hàm thuần, có test): tách số của TỪNG lần gọi AI (OUTBOX) với TỔNG cả phiên (SESSION_TOTAL), mỗi loại một số trung bình riêng. |
| [`token-baseline-report.ts`](token-baseline-report.ts) | `npm run metrics:token-baseline`: đọc ProviderUsageAttempt, ghi báo cáo token. |
