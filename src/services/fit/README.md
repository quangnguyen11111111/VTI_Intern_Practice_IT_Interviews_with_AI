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
| [`FitAssessmentService.ts`](FitAssessmentService.ts) | Điều phối Fit: load input, dựng context, gọi FitEngine + GapClassifier + CvQualityLinter, cache theo `inputsHash`, `ENGINE_VERSION`; acknowledge. |
| [`FitCalibration.ts`](FitCalibration.ts) | Tính sai số giữa điểm engine và điểm người chấm, và (FITJ-2) độ đồng ý theo từng yêu cầu JD (thang DU / MOT_PHAN / CHUYEN_DOI / KHONG_CO, kappa có trọng số); dùng bởi script calibration. |
| [`FitComparison.ts`](FitComparison.ts) | So sánh 2 FitAssessment (trước/sau). |
| [`FitEngine.ts`](FitEngine.ts) | Chấm độ phù hợp CV↔JD thuần (không I/O, không random): điểm, band, gợi ý mode TARGET/CALIBRATED/GAP_FOCUSED. F-05: kỹ năng chỉ được liệt kê (`listedOnly`) tính × `LISTED_ONLY_FACTOR` (0,5), trần 0,49, lý do `LISTED_ONLY`. FITAND-1: yêu cầu `skillMatch: ALL` = trung bình từng kỹ năng, `targetSkillId` là kỹ năng yếu nhất. |
| [`requirement-skill-match.ts`](requirement-skill-match.ts) | FITAND-1 (0 token): từ câu gốc của một yêu cầu JD, quyết định các kỹ năng của nó là "hoặc" (ANY: "Redux hoặc Zustand", "Java/Kotlin", "một trong các framework") hay "và" (ALL: "JavaScript và ReactJS", "Jest, RTL"). |
| [`GapClassifier.ts`](GapClassifier.ts) | Biến kết quả FitEngine thành hành động sửa CV (SURFACE/RENAME/CONFIRM/LEARN…), nguyên tắc trung thực. |
| [`RequirementEvidenceMatcher.ts`](RequirementEvidenceMatcher.ts) | Đối chiếu bằng chứng cho yêu cầu không ánh xạ được SkillNode (ngôn ngữ, học vấn, kinh nghiệm, domain). |
| [`RewriteAllService.ts`](RewriteAllService.ts) | "✨ Gợi ý sửa tất cả" (MATCH-2 bước 4): một lần gọi AI viết lại câu CV cho mọi yêu cầu còn sửa được, dựa trên gạch đầu dòng thật của bản nháp; RewriteGuard kiểm từng câu, câu không đạt giữ câu mẫu 0 token. |
| [`RewriteGuard.ts`](RewriteGuard.ts) | Kiểm tra bullet AI viết lại: loại nếu thêm số liệu (chữ số hoặc chữ), công nghệ, vai trò lãnh đạo hay bối cảnh (khách hàng, doanh nghiệp, production...) không có trong CV gốc, hoặc tráo công nghệ của câu gốc. |
| [`TailoredCvService.ts`](TailoredCvService.ts) | "CV theo JD": dựng bản nháp từ CandidateProfile, chèn bullet theo gap, tính lại điểm (`projectedScore`) 0 token, chỉ trên phần đã Giữ (`confirmedDraft`, MATCH-6); get/save/list. |
