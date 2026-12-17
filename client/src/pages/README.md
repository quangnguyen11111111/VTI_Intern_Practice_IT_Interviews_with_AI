# `client/src/pages/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mỗi file là MỘT TRANG ứng với một route trong App.tsx. Trang chỉ ghép các khối từ features/.

**Quy ước đặt tên:** `TenTrangPage.tsx`, tên trùng với thư mục feature tương ứng.

## Các file

| File | Tác dụng |
|---|---|
| [`AdminFitPolicyPage.tsx`](AdminFitPolicyPage.tsx) | Trang admin sửa bộ trọng số độ phù hợp (route /admin/fit-policy). |
| [`AdminInterviewBlueprintPage.tsx`](AdminInterviewBlueprintPage.tsx) | Trang admin quản lý blueprint phỏng vấn. |
| [`AdminMetricsPage.tsx`](AdminMetricsPage.tsx) | Trang admin xem số liệu thống kê. |
| [`AdminAvatarServerPage.tsx`](AdminAvatarServerPage.tsx) | Trang admin bật / tắt máy GPU L4 người phỏng vấn ảo (route /admin/avatar-server, AVATAR-1): xem trạng thái máy (đã tắt / đang bật / Ditto đang khởi động / sẵn sàng / đang tắt), nút Bật, nút Tắt (có hỏi lại), giờ tự tắt, số phiên video đang mở. Thay cho việc vào Google Cloud Console. |
| [`AdminProjectMapPage.tsx`](AdminProjectMapPage.tsx) | Trang admin "Sơ đồ luồng chức năng" (route /admin/project-map): chọn chức năng, xem luồng dạng mind-map, bấm ô để mở rộng nhánh và mở popup chi tiết kéo thả được (bấm lại ô / nút × để đóng, bấm ô khác thì chuyển), tìm kiếm toàn dự án. Hiển thị toàn màn hình (không Header/Footer), giao diện đen - trắng; cột danh sách thu gọn / mở lại được (có hiệu ứng, nhớ lựa chọn trên trình duyệt). |
| [`AdminProjectMapPage.test.tsx`](AdminProjectMapPage.test.tsx) | Kiểm thử trang sơ đồ luồng chức năng: tải sơ đồ, bấm ô để mở rộng và xem chi tiết, thu gọn, đổi chức năng, tìm kiếm rồi nhảy tới ô, thu gọn / mở lại cột danh sách, popup chi tiết (mở / chuyển ô / đóng bằng bấm lại, ×, Esc / kéo thả). |
| [`AdminQuestionBankPage.tsx`](AdminQuestionBankPage.tsx) | Trang admin quản lý ngân hàng câu hỏi. |
| [`AdminRoleLevelTechPage.tsx`](AdminRoleLevelTechPage.tsx) | Trang admin quản lý danh mục vị trí / cấp độ / công nghệ. |
| [`AdminSkillTaxonomyPage.tsx`](AdminSkillTaxonomyPage.tsx) | Trang admin quản lý cây kỹ năng. |
| [`AdminUsersPage.tsx`](AdminUsersPage.tsx) | Trang admin quản lý người dùng. |
| [`ChangePasswordPage.tsx`](ChangePasswordPage.tsx) | Trang đổi mật khẩu. |
| [`CvJdMatchPage.tsx`](CvJdMatchPage.tsx) | Trang "Đối chiếu CV & JD" (route /fit): tải JD + CV rồi mở màn hình đối chiếu /fit/:id; cuối trang là các bản CV theo JD đã soạn. |
| [`CvJdWorkspacePage.tsx`](CvJdWorkspacePage.tsx) | Màn hình đối chiếu một trang (route /fit/:id, MATCH-2): thanh điểm, danh sách yêu cầu JD bên trái, CV đang soạn bên phải, xuất DOCX / PDF; nút "Luyện phỏng vấn" ghi nhận đã đọc rồi chuyển sang /setup. Đường cũ /fit/:id/cv chuyển về đây. |
| [`ForgotPasswordPage.tsx`](ForgotPasswordPage.tsx) | Trang quên mật khẩu (nhập email để nhận OTP). |
| [`HomePage.tsx`](HomePage.tsx) | Trang chủ. |
| [`InterviewAnalyticsPage.tsx`](InterviewAnalyticsPage.tsx) | Trang thống kê kết quả phỏng vấn cá nhân (route /analytics). |
| [`InterviewHistoryPage.tsx`](InterviewHistoryPage.tsx) | Trang lịch sử phỏng vấn (route /history). |
| [`InterviewResultPage.tsx`](InterviewResultPage.tsx) | Trang kết quả một buổi phỏng vấn (route /interview/:sessionId/result). |
| [`InterviewRoomPage.tsx`](InterviewRoomPage.tsx) | Trang phòng phỏng vấn: chọn ConversationRoom (hội thoại) hoặc InterviewRoom (kiểu cũ) (route /interview/:sessionId). |
| [`InterviewSetupPage.tsx`](InterviewSetupPage.tsx) | Trang "Trải nghiệm phỏng vấn" 3 bước JD → CV → chọn chế độ & bắt đầu (route /setup). `?fit=<id>` (nút "Luyện phỏng vấn" ở /fit/:id): dùng lại JD + CV vừa đối chiếu, vào thẳng bước chọn chế độ. |
| [`LoginPage.tsx`](LoginPage.tsx) | Trang đăng nhập. |
| [`ProfilePage.tsx`](ProfilePage.tsx) | Trang hồ sơ cá nhân. |
| [`PrivacyPolicyPage.tsx`](PrivacyPolicyPage.tsx) | Trang Chính sách quyền riêng tư `/privacy` (PRIVACY-1), không cần đăng nhập; giữ hằng số `PRIVACY_POLICY_VERSION` + ngày hiệu lực. |
| [`RegisterPage.tsx`](RegisterPage.tsx) | Trang đăng ký tài khoản. |
| [`ResetPasswordPage.tsx`](ResetPasswordPage.tsx) | Trang đặt lại mật khẩu bằng mã OTP. |
| [`InterviewAnalyticsPage.test.tsx`](InterviewAnalyticsPage.test.tsx) | Kiểm thử trang thống kê phỏng vấn. |
| [`InterviewHistoryPage.test.tsx`](InterviewHistoryPage.test.tsx) | Kiểm thử trang lịch sử phỏng vấn. |
| [`PasswordRecoveryPage.test.tsx`](PasswordRecoveryPage.test.tsx) | Kiểm thử trang quên / đặt lại mật khẩu. |
| [`PrivacyPolicyPage.test.tsx`](PrivacyPolicyPage.test.tsx) | Kiểm thử trang chính sách: đủ 7 mục, nêu Google Gemini và xử lý ngoài Việt Nam, link tới Hồ sơ, đổi ngôn ngữ. |
| [`ProfilePage.test.tsx`](ProfilePage.test.tsx) | Kiểm thử trang hồ sơ cá nhân. |
