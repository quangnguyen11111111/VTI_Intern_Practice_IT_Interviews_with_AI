# `client/src/services/api/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Các hàm gọi API backend, chia theo nhóm tài nguyên (đều đi qua auth/apiClient.ts).

**Quy ước đặt tên:** `tenNhomApi.ts`; API admin bắt đầu bằng `admin`.

## Các file

| File | Tác dụng |
|---|---|
| [`adminAvatarServerApi.ts`](adminAvatarServerApi.ts) | Các hàm gọi API backend bật/tắt máy GPU người phỏng vấn ảo (admin, AVATAR-1): xem trạng thái, Bật, Tắt. |
| [`adminFitPolicyApi.ts`](adminFitPolicyApi.ts) | Các hàm gọi API backend cho bộ trọng số Fit (admin). |
| [`adminInterviewBlueprintApi.ts`](adminInterviewBlueprintApi.ts) | Các hàm gọi API backend cho blueprint phỏng vấn (admin). |
| [`adminMetricsApi.ts`](adminMetricsApi.ts) | Các hàm gọi API backend cho số liệu thống kê (admin). |
| [`adminProjectMapApi.ts`](adminProjectMapApi.ts) | Các hàm gọi API backend cho sơ đồ luồng chức năng (admin). |
| [`adminQuestionBankApi.ts`](adminQuestionBankApi.ts) | Các hàm gọi API backend cho ngân hàng câu hỏi (admin). |
| [`adminRoleLevelTechApi.ts`](adminRoleLevelTechApi.ts) | Các hàm gọi API backend cho danh mục vị trí / cấp độ / công nghệ. |
| [`adminSkillNodeApi.ts`](adminSkillNodeApi.ts) | Các hàm gọi API backend cho cây kỹ năng (admin). |
| [`adminSystemPromptApi.ts`](adminSystemPromptApi.ts) | Các hàm gọi API backend cho system prompt (admin). |
| [`adminUserApi.ts`](adminUserApi.ts) | Các hàm gọi API backend cho quản lý người dùng (admin). |
| [`avatarApi.ts`](avatarApi.ts) | API người phỏng vấn ảo (CALL-1): trạng thái máy dựng hình, mở/đóng kết nối WebRTC, đọc câu hiện tại, ngắt lời, gật đầu (`nod`, C5b). |
| [`fitApi.ts`](fitApi.ts) | Các hàm gọi API backend cho đánh giá độ phù hợp và CV theo JD. |
| [`intakeApi.ts`](intakeApi.ts) | Các hàm gọi API backend cho tải / xem / sửa / xoá JD và CV. |
| [`interviewApi.ts`](interviewApi.ts) | API phỏng vấn: tạo phiên, generate, turns, transcribe, progress, submit, history, analytics, setup-suggestion; kiểu dữ liệu phiên. |
| [`interviewApi.test.ts`](interviewApi.test.ts) | Kiểm thử các hàm gọi API phỏng vấn. |
