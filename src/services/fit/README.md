# `src/services/fit/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Đánh giá ĐỘ PHÙ HỢP CV ↔ JD: chấm điểm, phân loại lỗ hổng, kiểm tra chất lượng CV, CV theo JD, chống bịa đặt khi AI viết lại CV.

**Quy ước đặt tên:** Đổi logic chấm điểm thì phải tăng `ENGINE_VERSION` trong FitAssessmentService.ts.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`rules/`](rules/README.md) | 11 luật kiểm tra chất lượng CV (cv-r01 … cv-r11). Mỗi luật một file. |

## Các file

| File | Tác dụng |
|---|---|
| [`CvQualityLinter.ts`](CvQualityLinter.ts) | Chạy 11 luật `rules/cv-r01..r11` trên CV. |
| [`CvTailoringService.ts`](CvTailoringService.ts) | Vòng "tailor CV": xác nhận CONFIRM, gợi ý viết lại bằng AI, so sánh trước/sau. |
| [`FitAssessmentService.ts`](FitAssessmentService.ts) | Điều phối Fit: load input, dựng context, (FITJ-3, nếu bật) gọi người phán rồi gắn phán quyết, gọi FitEngine + GapClassifier + CvQualityLinter, cache theo `inputsHash` (gồm `ENGINE_VERSION` + khoá người phán), lưu `requirementJudgments` / `judge`; acknowledge. |
| [`FitCalibration.ts`](FitCalibration.ts) | Tính sai số giữa điểm engine và điểm người chấm, và (FITJ-2) độ đồng ý theo từng yêu cầu JD (thang DU / MOT_PHAN / CHUYEN_DOI / KHONG_CO, dùng chung `JudgeLevel` của FitEngine, kappa có trọng số); yêu cầu có phán quyết (FITJ-3) lấy mức của người phán; dùng bởi script calibration. |
| [`FitComparison.ts`](FitComparison.ts) | So sánh 2 FitAssessment (trước/sau). |
| [`FitEngine.ts`](FitEngine.ts) | Chấm độ phù hợp CV↔JD thuần (không I/O, không random): điểm, band, gợi ý mode TARGET/CALIBRATED/GAP_FOCUSED. F-05: kỹ năng chỉ được liệt kê (`listedOnly`) tính × `LISTED_ONLY_FACTOR` (0,5), trần 0,49, lý do `LISTED_ONLY`. FITAND-1: yêu cầu `skillMatch: ALL` = trung bình từng kỹ năng, `targetSkillId` là kỹ năng yếu nhất. FITJ-3: yêu cầu có `judged` thì m lấy theo mức người phán (`JUDGE_LEVEL_MATCH`), chỉ ở mục Kỹ năng thì × 0,5 trần 0,49; lý do `JUDGED_PARTIAL` cho MOT_PHAN không có lý do cụ thể hơn. FITJ-5: `mustWeakestWeight` (độ phủ MUST trộn với m yếu nhất), `blockerMode` (NONE: blocker chỉ cảnh báo, không hạ band), `judgeLevelMatch` (đổi điểm từng mức phán, `judgeLevelMatchFor`); mặc định cho kết quả như cũ. |
| [`fit-weight-learning.ts`](fit-weight-learning.ts) | FITJ-5, hàm thuần: học trọng số FitPolicy từ nhãn. Tham số ↔ policy (`policyFromTheta`), ràng buộc (`feasible`: MUST > NICE, khớp đúng ≥ cha/con ≥ liên quan…), chấm lại bằng `compute` thật, dò lưới từng tham số nhiều điểm xuất phát (`learnPolicy`), kiểm chéo bỏ-một-JD (`crossValidateByJd`). Dùng bởi `scripts/fit-learn-weights.ts`. |
| [`FitRequirementJudge.ts`](FitRequirementJudge.ts) | FITJ-3, **mặc định tắt** (`FIT_JUDGE_ENABLED`): người phán từng yêu cầu JD. Gọi AI 3 lần song song trên hồ sơ CV đã bóc tách, lấy trung vị; tắt / đầu vào LEXICAL / cầu dao `fitJudge` mở / dưới 2 lần đạt → không phán, dùng công thức. `cacheKey` = phiên bản prompt + model + nhiệt độ. |
| [`requirement-judgment.ts`](requirement-judgment.ts) | FITJ-3, hàm thuần: `renderCvForJudge` (hồ sơ CV → các mục có nhãn, không có tóm tắt AI, dòng liên hệ bị che), `locateQuote` / `checkVerdict` (câu trích phải có thật trong CV), `combineJudgeRuns` (trung vị ≥ 2 phiếu, `listedOnly`), `applyJudgments`. |
| [`requirement-skill-match.ts`](requirement-skill-match.ts) | FITAND-1 (0 token): từ câu gốc của một yêu cầu JD, quyết định các kỹ năng của nó là "hoặc" (ANY: "Redux hoặc Zustand", "Java/Kotlin", "một trong các framework") hay "và" (ALL: "JavaScript và ReactJS", "Jest, RTL"). |
| [`GapClassifier.ts`](GapClassifier.ts) | Biến kết quả FitEngine thành hành động sửa CV (SURFACE/RENAME/CONFIRM/LEARN…), nguyên tắc trung thực. `withRequirementFixed` bỏ phán quyết của yêu cầu đang giả định đã sửa (FITJ-3). |
| [`RequirementEvidenceMatcher.ts`](RequirementEvidenceMatcher.ts) | Đối chiếu bằng chứng cho yêu cầu không ánh xạ được SkillNode (ngôn ngữ, học vấn, kinh nghiệm, domain). |
| [`RewriteAllService.ts`](RewriteAllService.ts) | "✨ Gợi ý sửa tất cả" (MATCH-2 bước 4): một lần gọi AI viết lại câu CV cho mọi yêu cầu còn sửa được, dựa trên gạch đầu dòng thật của bản nháp; RewriteGuard kiểm từng câu, câu không đạt giữ câu mẫu 0 token. |
| [`RewriteGuard.ts`](RewriteGuard.ts) | Kiểm tra bullet AI viết lại: loại nếu thêm số liệu (chữ số hoặc chữ), công nghệ, vai trò lãnh đạo hay bối cảnh (khách hàng, doanh nghiệp, production...) không có trong CV gốc, hoặc tráo công nghệ của câu gốc. |
| [`TailoredCvService.ts`](TailoredCvService.ts) | "CV theo JD": dựng bản nháp từ CandidateProfile, chèn bullet theo gap, tính lại điểm (`projectedScore`) 0 token, chỉ trên phần đã Giữ (`confirmedDraft`, MATCH-6); get/save/list. |
