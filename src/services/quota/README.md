# `src/services/quota/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Hạn mức sử dụng mỗi ngày: số phiên phỏng vấn, số lần tải JD/CV, số lần chuyển giọng nói thành chữ (giữ chỗ → xác nhận → hoàn lại).

## Các file

| File | Tác dụng |
|---|---|
| [`IntakeQuotaService.ts`](IntakeQuotaService.ts) | Hạn mức tải JD/CV mỗi ngày: giữ chỗ → xác nhận → hoàn lại. |
| [`InterviewQuotaService.ts`](InterviewQuotaService.ts) | Service quota phỏng vấn (reserve / commit / release) và `interviewGenerateQuotaKey` (khoá một lượt quota của một phiên, dùng chung cho middleware và worker hoàn lượt). |
| [`SttQuotaService.ts`](SttQuotaService.ts) | Hạn mức STT theo ngày (reserve +1 có điều kiện / release −1). |
