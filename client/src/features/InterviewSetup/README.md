# `client/src/features/InterviewSetup/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** "Trải nghiệm phỏng vấn" (/setup): stepper 3 bước JD → CV → chọn chế độ & bắt đầu (không hiện báo cáo Fit), hoặc tab thủ công. `useFitFlow`, bước 1–2 và `StepIndicator` được trang /fit (`features/CvJdMatch/`) dùng lại.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`components/`](components/README.md) | Component phụ của màn hình chuẩn bị phỏng vấn. |
| [`steps/`](steps/README.md) | Mỗi file là một bước của stepper chuẩn bị phỏng vấn. |

## Các file

| File | Tác dụng |
|---|---|
| [`index.ts`](index.ts) | Xuất lại (re-export) các thành phần của feature để import gọn. |
| [`InterviewSetupForm.tsx`](InterviewSetupForm.tsx) | Form "Trải nghiệm phỏng vấn" (/setup): stepper JD → CV → chọn chế độ & bắt đầu (không có báo cáo độ phù hợp), hoặc tab thủ công. Đến từ "Luyện phỏng vấn" ở /fit/:id thì vào thẳng bước 3 với JD + CV đó. |
| [`ModeSelector.tsx`](ModeSelector.tsx) | Ô chọn chế độ luyện tập (TARGET / CALIBRATED / GAP_FOCUSED). |
| [`types.ts`](types.ts) | Kiểu dữ liệu luồng chuẩn bị phỏng vấn. |
| [`useFitFlow.ts`](useFitFlow.ts) | State machine của stepper JD → CV → tính Fit, dùng chung cho trang /setup "Trải nghiệm phỏng vấn" (JD → CV → chọn chế độ) và trang /fit "Đối chiếu CV & JD" (JD → CV → mở báo cáo /fit/:id). |
| [`useInterviewSetup.ts`](useInterviewSetup.ts) | Hook xử lý form chuẩn bị phỏng vấn thủ công: tải danh mục, tạo phiên. |
| [`InterviewSetupForm.test.tsx`](InterviewSetupForm.test.tsx) | Kiểm thử form chuẩn bị phỏng vấn. |
