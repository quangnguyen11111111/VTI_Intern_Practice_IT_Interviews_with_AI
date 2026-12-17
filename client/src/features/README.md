# `client/src/features/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các khối giao diện + hook theo TÍNH NĂNG. Tên thư mục trùng với tên trang trong pages/ (ví dụ `features/InterviewHistory` ↔ `pages/InterviewHistoryPage.tsx`).

**Quy ước đặt tên:** Thư mục feature: PascalCase. Component `TenComponent.tsx`, hook `useTen.ts`, kiểu `types.ts`; feature lớn chia thêm `components/`, `hooks/`. Test đặt cạnh file, đuôi `.test.ts(x)`.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`AdminFitPolicy/`](AdminFitPolicy/README.md) | Màn hình admin sửa bộ trọng số chấm độ phù hợp. |
| [`AdminInterviewBlueprint/`](AdminInterviewBlueprint/README.md) | Màn hình admin quản lý blueprint phỏng vấn. |
| [`AdminMetrics/`](AdminMetrics/README.md) | Màn hình admin xem số liệu thống kê. |
| [`AdminAvatarServer/`](AdminAvatarServer/README.md) | (AVATAR-1) Trang admin bật / tắt máy GPU L4 người phỏng vấn ảo: kiểu dữ liệu + hook tải trạng thái, tự cập nhật, gọi Bật / Tắt. |
| [`AdminProjectMap/`](AdminProjectMap/README.md) | Màn hình admin "Sơ đồ luồng chức năng": luồng từng chức năng dạng mind-map, bấm ô để mở rộng và mở popup chi tiết kéo thả được (file / hàm / tác dụng). |
| [`AdminQuestionBank/`](AdminQuestionBank/README.md) | Màn hình admin quản lý ngân hàng câu hỏi (kể cả AI soạn nháp, AI rà soát). |
| [`AdminRoleLevelTech/`](AdminRoleLevelTech/README.md) | Màn hình admin quản lý danh mục vị trí / cấp độ / công nghệ. |
| [`AdminSkillTaxonomy/`](AdminSkillTaxonomy/README.md) | Màn hình admin quản lý cây kỹ năng. |
| [`AdminUsers/`](AdminUsers/README.md) | Màn hình admin quản lý người dùng. |
| [`AuthForms/`](AuthForms/README.md) | Các form đăng nhập / đăng ký / nút Google (phần giao diện; phần phiên đăng nhập nằm ở src/auth). |
| [`CvJdMatch/`](CvJdMatch/README.md) | "Đối chiếu CV & JD" (/fit): tải JD → tải CV → mở màn hình đối chiếu /fit/:id; danh sách CV theo JD đã soạn. |
| [`CvJdWorkspace/`](CvJdWorkspace/README.md) | Màn hình đối chiếu một trang /fit/:id: thanh điểm, danh sách yêu cầu JD (mỗi dòng một việc), mục phụ thu gọn. |
| [`Intake/`](Intake/README.md) | Tải file JD/CV và xem/sửa kết quả bóc tách. |
| [`InterviewAnalytics/`](InterviewAnalytics/README.md) | Thống kê kết quả phỏng vấn cá nhân (biểu đồ). |
| [`InterviewHistory/`](InterviewHistory/README.md) | Lịch sử các phiên phỏng vấn. |
| [`InterviewResult/`](InterviewResult/README.md) | Kết quả một buổi phỏng vấn: điểm, radar, nhận xét, lộ trình học, độ phủ JD. |
| [`InterviewRoom/`](InterviewRoom/README.md) | Phòng phỏng vấn: ConversationRoom (dạng chat, phiên mới) và InterviewRoom (dạng bài thi, phiên cũ). |
| [`InterviewSetup/`](InterviewSetup/README.md) | Chuẩn bị phỏng vấn: stepper 4 bước JD → CV → báo cáo Fit → chọn chế độ & bắt đầu, hoặc tab thủ công. |
| [`Profile/`](Profile/README.md) | Khối trên trang hồ sơ cá nhân: xoá tài khoản (M3). |
| [`TailoredCv/`](TailoredCv/README.md) | Phần soạn CV của màn hình /fit/:id: trình soạn, tải / lưu bản nháp, xuất DOCX / in PDF. |
