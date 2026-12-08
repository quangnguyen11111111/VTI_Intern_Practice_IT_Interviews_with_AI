# `src/services/project-map/flows/interview/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Mỗi file khai báo luồng của MỘT chức năng nhóm PHỎNG VẤN (chuẩn bị phiên, sinh câu hỏi, hội thoại theo lượt, giọng nói, chấm điểm, lịch sử, bài thi cũ) trên sơ đồ `/admin/project-map`. Tên file = mã chức năng (`id`). Thứ tự hiển thị do mảng trong `../interview-flows.ts` quyết định.

## Các file

| File | Tác dụng |
|---|---|
| [`abandon-resume.ts`](abandon-resume.ts) | Luồng "Bỏ dở / kết thúc sớm / tiếp tục phiên" trên sơ đồ (M2): nút "Kết thúc buổi" trong phòng phỏng vấn, POST /interviews/:id/abandon (bỏ phiên hoặc chấm phần đã trả lời), job đóng phiên quá lâu không hoạt động, nút "Tiếp tục" ở lịch sử. |
| [`conversation.ts`](conversation.ts) | Luồng "Phỏng vấn hội thoại theo lượt" trên sơ đồ: phòng chat, gửi từng câu trả lời, chấm độ phủ 0 token, quyết định hỏi nối tiếp / sang chủ đề mới / câu kết / kết thúc, đổi độ khó, và đưa lệnh chấm điểm vào Outbox. |
| [`evaluation-result.ts`](evaluation-result.ts) | Luồng "Chấm điểm & xem kết quả" trên sơ đồ: worker nền gọi AI chấm cả buổi một lần, kiểm tra kết quả, lưu và chuyển phiên COMPLETED, rồi trang kết quả hiển thị điểm, radar, nhận xét, lộ trình học, mục theo JD. |
| [`history-analytics.ts`](history-analytics.ts) | Luồng "Lịch sử & thống kê cá nhân" trên sơ đồ: trang /history (lọc, sắp xếp, phân trang các phiên) và /analytics (điểm theo thời gian, trung bình theo tiêu chí). Mỗi bước có mô tả làm gì, làm thế nào. |
| [`interview-setup.ts`](interview-setup.ts) | Luồng "Chuẩn bị & tạo phiên phỏng vấn" trên sơ đồ: trang /setup (stepper JD → CV → Fit → chế độ hoặc tab thủ công), tạo phiên PENDING, rồi vào phòng phỏng vấn và gửi lệnh sinh câu hỏi có chống trùng. |
| [`legacy-exam.ts`](legacy-exam.ts) | Luồng "Phỏng vấn kiểu bài thi (5 câu, nộp một lần)" trên sơ đồ: phòng thi 5 câu, tự lưu nháp, nộp một lần qua Outbox, và vòng đời trạng thái phiên (CAS theo version). Mỗi bước có mô tả làm gì, làm thế nào. |
| [`practice-weak-topics.ts`](practice-weak-topics.ts) | Luồng "Luyện chủ đề yếu" trên sơ đồ (4.4): trang kết quả lấy các kỹ năng làm kém của phiên, nút "Luyện chủ đề này" tạo phiên mới kèm focusSkillIds, bộ chọn câu ưu tiên câu thuộc kỹ năng đó. |
| [`question-generation.ts`](question-generation.ts) | Luồng "Sinh câu hỏi cho phiên" trên sơ đồ: worker nền lấy lệnh từ Outbox, chọn câu hỏi (ngân hàng câu hỏi + AI cá nhân hoá / dự phòng), lưu câu hỏi, chuyển phiên sang IN_PROGRESS và báo client qua SSE. |
| [`virtual-interviewer.ts`](virtual-interviewer.ts) | Luồng "Người phỏng vấn ảo (gọi video)" trên sơ đồ: backend chuyển SDP sang máy dựng hình LiveTalking trên VM GPU, đọc câu đang hỏi bằng Cloud TTS rồi gửi giọng cho avatar nhép môi; máy tắt thì client dùng dự phòng. |
| [`voice-answer.ts`](voice-answer.ts) | Luồng "Trả lời bằng giọng nói" trên sơ đồ: đọc to câu hỏi, ghi âm câu trả lời, gửi lên server chuyển thành chữ (kiểm định dạng, hạn mức, cầu dao, hậu xử lý) rồi đổ chữ vào ô trả lời để người dùng sửa. |
