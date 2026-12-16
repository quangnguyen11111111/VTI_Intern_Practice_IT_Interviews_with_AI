# `src/services/project-map/flows/user/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mỗi file khai báo luồng của MỘT chức năng nhóm NGƯỜI DÙNG (tài khoản, hồ sơ, tải JD/CV, báo cáo độ phù hợp, CV theo JD, Đối chiếu CV & JD) trên sơ đồ `/admin/project-map`. Tên file = mã chức năng (`id`). Thứ tự hiển thị do mảng trong `../user-flows.ts` quyết định.

## Các file

| File | Tác dụng |
|---|---|
| [`auth.ts`](auth.ts) | Luồng "Tài khoản & đăng nhập" trên sơ đồ: đăng nhập email, đăng ký, đăng nhập Google, giữ phiên bằng refresh token, quên / đặt lại / đổi mật khẩu và đăng xuất. Mỗi bước có mô tả làm gì, làm thế nào. |
| [`cv-jd-match.ts`](cv-jd-match.ts) | Luồng "Đối chiếu CV & JD" trên sơ đồ: trang /fit (stepper tải JD → tải CV → tính Fit rồi mở báo cáo /fit/:id) và danh sách các bản CV theo JD đã soạn. Mỗi bước có mô tả làm gì, làm thế nào. |
| [`fit-report.ts`](fit-report.ts) | Luồng "Báo cáo độ phù hợp CV ↔ JD" trên sơ đồ: giao diện báo cáo, tạo đánh giá (chấm điểm 0 token, phân loại lỗ hổng, lint CV), xem, xác nhận đã đọc, xác nhận có / không có kỹ năng và so sánh với lần trước. |
| [`intake.ts`](intake.ts) | Luồng "Tải & bóc tách JD / CV" trên sơ đồ: giao diện bước 1–2 của /setup và /fit, nhận file, đọc file trong worker cô lập, chặn CV xấu, bóc tách bằng AI (hoặc dự phòng không AI), chuẩn hoá kỹ năng, sửa / xoá. |
| [`profile.ts`](profile.ts) | Luồng "Hồ sơ cá nhân" trên sơ đồ: xem / sửa thông tin cá nhân, bật / tắt đồng ý cho hệ thống xử lý CV và trang Chính sách quyền riêng tư mà lời đồng ý dẫn tới. Mỗi bước có mô tả làm gì, làm thế nào. |
| [`tailored-cv.ts`](tailored-cv.ts) | Luồng "CV theo JD" trên sơ đồ: dựng bản nháp CV từ hồ sơ + báo cáo Fit, chèn gợi ý, nhờ AI viết lại có kiểm tra bịa đặt, tính điểm ước tính 0 token, tự lưu, xuất DOCX / PDF. |
