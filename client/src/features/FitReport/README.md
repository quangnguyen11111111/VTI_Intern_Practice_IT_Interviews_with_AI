# `client/src/features/FitReport/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Báo cáo độ phù hợp CV ↔ JD.

## Các file

| File | Tác dụng |
|---|---|
| [`CvImprovementPanel.tsx`](CvImprovementPanel.tsx) | Khối gợi ý cải thiện CV (các lỗi CV phát hiện được và cách sửa). |
| [`FitComparisonPanel.tsx`](FitComparisonPanel.tsx) | Khối so sánh điểm phù hợp giữa hai lần đánh giá. |
| [`FitReportView.tsx`](FitReportView.tsx) | Hiển thị toàn bộ báo cáo độ phù hợp CV ↔ JD (điểm, yêu cầu đạt/thiếu, lỗ hổng, gợi ý). |
| [`fitSummary.ts`](fitSummary.ts) | Gom yêu cầu JD thành nhóm hiển thị, chọn tối đa 3 gap nên sửa trước. |
| [`useFitReport.ts`](useFitReport.ts) | Hook tải báo cáo độ phù hợp và xử lý xác nhận kỹ năng. |
| [`fitSummary.test.ts`](fitSummary.test.ts) | Kiểm thử hàm tóm tắt báo cáo độ phù hợp. |
