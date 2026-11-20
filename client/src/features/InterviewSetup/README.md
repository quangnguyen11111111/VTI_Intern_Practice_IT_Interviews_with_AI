# `client/src/features/InterviewSetup/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Chuẩn bị phỏng vấn: stepper 4 bước JD → CV → báo cáo Fit → chọn chế độ & bắt đầu, hoặc tab thủ công.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`components/`](components/README.md) | Component phụ của màn hình chuẩn bị phỏng vấn. |
| [`steps/`](steps/README.md) | Mỗi file là một bước của stepper chuẩn bị phỏng vấn. |

## Các file

| File | Tác dụng |
|---|---|
| [`index.ts`](index.ts) | Xuất lại (re-export) các thành phần của feature để import gọn. |
| [`InterviewSetupForm.tsx`](InterviewSetupForm.tsx) | Form chuẩn bị phỏng vấn: chọn cách bắt đầu (từ JD/CV hoặc thủ công). |
| [`ModeSelector.tsx`](ModeSelector.tsx) | Ô chọn chế độ luyện tập (TARGET / CALIBRATED / GAP_FOCUSED). |
| [`types.ts`](types.ts) | Kiểu dữ liệu luồng chuẩn bị phỏng vấn. |
| [`useFitFlow.ts`](useFitFlow.ts) | State machine của stepper JD → CV → Fit → mode; công tắc tắt báo cáo Fit (vẫn tính Fit ngầm). |
| [`useInterviewSetup.ts`](useInterviewSetup.ts) | Hook xử lý form chuẩn bị phỏng vấn thủ công: tải danh mục, tạo phiên. |
| [`InterviewSetupForm.test.tsx`](InterviewSetupForm.test.tsx) | Kiểm thử form chuẩn bị phỏng vấn. |
