# `client/src/features/CvJdMatch/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Tính năng "Đối chiếu CV & JD" (route `/fit`, thay trang "CV của tôi" `/cv` cũ từ 08/12/2026): tải JD → tải CV → mở màn hình đối chiếu & sửa CV `/fit/:id`. Dùng lại `useFitFlow` và bước 1–2 của `features/InterviewSetup/`.

## Các file

| File | Tác dụng |
|---|---|
| [`CvJdMatchForm.tsx`](CvJdMatchForm.tsx) | Stepper "Đối chiếu CV & JD" (/fit): tải JD → tải CV → tính độ phù hợp rồi mở màn hình đối chiếu /fit/:id. |
| [`TailoredCvList.tsx`](TailoredCvList.tsx) | Danh sách các bản "CV theo JD" đã soạn ở cuối trang /fit, để mở lại màn hình đối chiếu của bản đó. |
| [`CvJdMatchForm.test.tsx`](CvJdMatchForm.test.tsx) | Kiểm thử stepper "Đối chiếu CV & JD": 3 bước JD → CV → đối chiếu, tính Fit xong thì mở /fit/:id. |
