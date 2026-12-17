# `client/src/features/FitReport/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Báo cáo độ phù hợp CV ↔ JD.

## Các file

| File | Tác dụng |
|---|---|
| [`FitComparisonPanel.tsx`](FitComparisonPanel.tsx) | Khối so sánh điểm phù hợp giữa hai lần đánh giá. |
| [`FitReportView.tsx`](FitReportView.tsx) | Báo cáo độ phù hợp CV ↔ JD, chỉ để xem và quyết định (MATCH-1): kết luận + điểm, bảng đối chiếu từng yêu cầu lọc được, trình bày CV, chủ đề phỏng vấn. Thao tác sửa CV nằm ở trang `/fit/:id/cv`. |
| [`fitSummary.ts`](fitSummary.ts) | Gom yêu cầu JD thành nhóm hiển thị cho bảng đối chiếu (mỗi yêu cầu kèm việc nên làm), xếp mục cần sửa lên trước, đếm số yêu cầu sửa được, lọc theo nhóm. |
| [`useFitReport.ts`](useFitReport.ts) | Hook tải báo cáo độ phù hợp và xử lý xác nhận kỹ năng. |
| [`fitSummary.test.ts`](fitSummary.test.ts) | Kiểm thử hàm tóm tắt báo cáo độ phù hợp. |
