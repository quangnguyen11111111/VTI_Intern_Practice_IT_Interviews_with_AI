# `tests/fit/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test đánh giá độ phù hợp CV ↔ JD và CV theo JD.

## Các file

| File | Tác dụng |
|---|---|
| [`cv-quality-linter.unit.test.ts`](cv-quality-linter.unit.test.ts) | Kiểm thử 11 luật kiểm tra chất lượng CV. |
| [`cv-tailoring-service.unit.test.ts`](cv-tailoring-service.unit.test.ts) | Kiểm thử CvTailoringService (Phase 3, nâng coverage services/fit/**): xác nhận CONFIRM, gợi ý viết lại bằng AI (lọc câu bịa số / bịa kỹ năng, rơi về câu mẫu), chọn đoạn CV gốc theo vị trí gap, so sánh trước / sau. |
| [`cv-tailoring-e2e.integration.test.ts`](cv-tailoring-e2e.integration.test.ts) | Kiểm thử trọn luồng CV theo JD. |
| [`fit-assessment-degraded-banner.unit.test.ts`](fit-assessment-degraded-banner.unit.test.ts) | Kiểm thử thông báo khi báo cáo Fit chạy ở chế độ giảm cấp (AI lỗi). |
| [`fit-assessment-service.unit.test.ts`](fit-assessment-service.unit.test.ts) | Kiểm thử service tạo / lấy đánh giá độ phù hợp (khoá cache có phần người phán `NOJUDGE`). |
| [`fit-comparison.unit.test.ts`](fit-comparison.unit.test.ts) | Kiểm thử FitComparison (so sánh 2 lần đánh giá trước / sau): cải thiện, giảm, không đổi theo độ khớp hoặc theo bậc trạng thái, yêu cầu chỉ có ở một phía, sắp xếp và đếm. |
| [`fit-degraded.unit.test.ts`](fit-degraded.unit.test.ts) | Kiểm thử đánh giá độ phù hợp khi AI lỗi hoặc trả dữ liệu xấu. |
| [`fit-weight-learning.unit.test.ts`](fit-weight-learning.unit.test.ts) | Kiểm thử FITJ-5: tham số mới của FitEngine (mặc định như cũ, `mustWeakestWeight`, `blockerMode` NONE, `judgeLevelMatch`), schema PATCH nhận / từ chối trường mới, ràng buộc tham số, bộ học tìm lại được trọng số đã biết, chạy tất định, kiểm chéo bỏ-một-JD. |
| [`fit-calibration-requirement.unit.test.ts`](fit-calibration-requirement.unit.test.ts) | Kiểm thử FITJ-2: thang mức đáp ứng từng yêu cầu (engine → mức, FITJ-3: có phán quyết thì lấy mức người phán), đọc CSV nhãn theo yêu cầu, độ đồng ý + kappa có trọng số, và đóng băng / nạp lại hồ sơ bóc tách (đổi id kỹ năng ↔ mã) của bộ hiệu chuẩn Fit. |
| [`fit-engine.unit.test.ts`](fit-engine.unit.test.ts) | Kiểm thử công thức chấm điểm độ phù hợp CV ↔ JD (có nhóm F-05: kỹ năng chỉ được liệt kê × 0,5, trần WEAK_EVIDENCE, vẫn là blocker). |
| [`fit-requirement-judge.unit.test.ts`](fit-requirement-judge.unit.test.ts) | Kiểm thử người phán (FITJ-3): gọi AI 3 lần, trung vị, câu trích bịa bị bỏ, FALLBACK khi chỉ 1/3 lần đạt, không gọi khi tắt / LEXICAL / cầu dao mở, khoá cache theo model + nhiệt độ; prompt đóng khối dữ liệu, bỏ phán quyết sai khuôn; FitAssessmentService chấm theo phán quyết và lưu lại. |
| [`rewrite-all-service.unit.test.ts`](rewrite-all-service.unit.test.ts) | Kiểm thử "Gợi ý sửa tất cả" (MATCH-2 bước 4): RewriteAllService (một lần gọi AI, RewriteGuard từng câu, câu viết lại đúng câu gốc, lỗi AI → 503, không còn gì → 409), prompt batch và buildInserts dùng `replaces`. |
| [`requirement-skill-match.unit.test.ts`](requirement-skill-match.unit.test.ts) | Test FITAND-1: nhận dạng yêu cầu "và" / "hoặc" từ câu gốc JD và cách FitEngine chấm yêu cầu 'ALL' (trung bình từng kỹ năng, chỉ vào kỹ năng yếu nhất) so với 'ANY'. |
| [`requirement-judgment.unit.test.ts`](requirement-judgment.unit.test.ts) | Kiểm thử hàm thuần FITJ-3: dựng CV cho người phán (không có tóm tắt AI, che liên hệ), tìm câu trích, gộp trung vị / `listedOnly`, FitEngine chấm theo phán quyết, `withRequirementFixed` bỏ phán quyết cũ. |
| [`fit-gate.unit.test.ts`](fit-gate.unit.test.ts) | Kiểm thử cổng chặn: phải có đánh giá Fit trước khi phỏng vấn theo JD/CV. |
| [`gap-classifier.unit.test.ts`](gap-classifier.unit.test.ts) | Kiểm thử phân loại lỗ hổng kỹ năng. |
| [`jd-cv-fit-report-e2e.integration.test.ts`](jd-cv-fit-report-e2e.integration.test.ts) | Kiểm thử trọn luồng tải JD + CV → báo cáo độ phù hợp. |
| [`fit-skill-stuffing.integration.test.ts`](fit-skill-stuffing.integration.test.ts) | Kiểm thử F-05 qua HTTP (LEXICAL): nhồi Docker/Kubernetes/Redis vào mục Kỹ năng được điểm thấp hơn CV có kinh nghiệm Docker thật, band không tăng, lý do LISTED_ONLY; Node.js dùng trong kinh nghiệm không bị CV-R02 báo nhầm. |
| [`requirement-evidence-matcher.unit.test.ts`](requirement-evidence-matcher.unit.test.ts) | Kiểm thử ghép yêu cầu JD với bằng chứng trong CV. |
| [`rewrite-guard.unit.test.ts`](rewrite-guard.unit.test.ts) | Kiểm thử chống bịa đặt khi AI viết lại CV. |
| [`tailored-cv-branches.unit.test.ts`](tailored-cv-branches.unit.test.ts) | Kiểm thử các nhánh còn thiếu của TailoredCvService (Phase 3, nâng coverage services/fit/**): dựng bản nháp khi thiếu / có insights, đổi tên kỹ năng theo JD, chọn vị trí chèn bullet, gợi ý AI, làm sạch bản nháp, và get / save / list qua repository giả. |
| [`tailored-cv-service.unit.test.ts`](tailored-cv-service.unit.test.ts) | Kiểm thử bản nháp CV theo JD và điểm ước tính. |
