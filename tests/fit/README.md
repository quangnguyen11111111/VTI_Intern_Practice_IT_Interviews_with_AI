# `tests/fit/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test đánh giá độ phù hợp CV ↔ JD và CV theo JD.

## Các file

| File | Tác dụng |
|---|---|
| [`cv-quality-linter.unit.test.ts`](cv-quality-linter.unit.test.ts) | Kiểm thử 11 luật kiểm tra chất lượng CV. |
| [`cv-tailoring-e2e.integration.test.ts`](cv-tailoring-e2e.integration.test.ts) | Kiểm thử trọn luồng CV theo JD. |
| [`fit-assessment-degraded-banner.unit.test.ts`](fit-assessment-degraded-banner.unit.test.ts) | Kiểm thử thông báo khi báo cáo Fit chạy ở chế độ giảm cấp (AI lỗi). |
| [`fit-assessment-service.unit.test.ts`](fit-assessment-service.unit.test.ts) | Kiểm thử service tạo / lấy đánh giá độ phù hợp. |
| [`fit-degraded.unit.test.ts`](fit-degraded.unit.test.ts) | Kiểm thử đánh giá độ phù hợp khi AI lỗi hoặc trả dữ liệu xấu. |
| [`fit-engine.unit.test.ts`](fit-engine.unit.test.ts) | Kiểm thử công thức chấm điểm độ phù hợp CV ↔ JD. |
| [`fit-gate.unit.test.ts`](fit-gate.unit.test.ts) | Kiểm thử cổng chặn: phải có đánh giá Fit trước khi phỏng vấn theo JD/CV. |
| [`gap-classifier.unit.test.ts`](gap-classifier.unit.test.ts) | Kiểm thử phân loại lỗ hổng kỹ năng. |
| [`jd-cv-fit-report-e2e.integration.test.ts`](jd-cv-fit-report-e2e.integration.test.ts) | Kiểm thử trọn luồng tải JD + CV → báo cáo độ phù hợp. |
| [`requirement-evidence-matcher.unit.test.ts`](requirement-evidence-matcher.unit.test.ts) | Kiểm thử ghép yêu cầu JD với bằng chứng trong CV. |
| [`rewrite-guard.unit.test.ts`](rewrite-guard.unit.test.ts) | Kiểm thử chống bịa đặt khi AI viết lại CV. |
| [`tailored-cv-service.unit.test.ts`](tailored-cv-service.unit.test.ts) | Kiểm thử bản nháp CV theo JD và điểm ước tính. |
