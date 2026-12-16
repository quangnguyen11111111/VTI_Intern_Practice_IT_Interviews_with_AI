# `client/src/features/InterviewResult/components/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Component của màn hình kết quả.

## Các file

| File | Tác dụng |
|---|---|
| [`EvaluationFailedView.tsx`](EvaluationFailedView.tsx) | Màn kết quả khi AI chấm điểm thất bại (C1): câu trả lời vẫn lưu, điểm sơ bộ từng câu, nút "Chấm lại bằng AI". |
| [`EvaluationFailedView.test.tsx`](EvaluationFailedView.test.tsx) | Kiểm thử màn chấm lỗi: hiện điểm sơ bộ, bỏ câu kết, nút chấm lại, hiện lỗi. |
| [`FeedbackList.tsx`](FeedbackList.tsx) | Danh sách nhận xét chi tiết cho từng câu trả lời, kèm ý chính đã nêu / còn thiếu (Phase 4) khi phiên đã chấm xong. |
| [`FeedbackList.test.tsx`](FeedbackList.test.tsx) | Kiểm thử danh sách nhận xét (Phase 4): hiện ý chính đã nêu / còn thiếu khi server trả `keyPointReview`; không có thì không hiện. SCORE-1: ghi chú "điểm nên xem lại" theo `scoreCheckFlag`. |
| [`JdCoverageSummary.tsx`](JdCoverageSummary.tsx) | Khối "Theo yêu cầu JD": các yêu cầu của JD đã được thể hiện qua câu trả lời hay chưa. |
| [`SkillEvidenceSummary.tsx`](SkillEvidenceSummary.tsx) | Khối "Đối chiếu với CV" trên trang kết quả (F-03): kỹ năng CV ghi nhưng buổi này chưa thể hiện được, và kỹ năng bạn thể hiện nhưng CV chưa ghi. Server tính 0 token; không có dữ liệu thì ẩn. |
| [`SkillEvidenceSummary.test.tsx`](SkillEvidenceSummary.test.tsx) | Kiểm thử khối "Đối chiếu với CV" (F-03): hiện hai nhóm kỹ năng theo ngôn ngữ, có ghi chú "chỉ để gợi ý"; không có dữ liệu / cả hai nhóm rỗng thì ẩn. |
| [`LearningPathView.tsx`](LearningPathView.tsx) | Hiển thị lộ trình học gợi ý sau buổi phỏng vấn. |
| [`RadarScoreChart.tsx`](RadarScoreChart.tsx) | Biểu đồ radar điểm theo từng tiêu chí. |
| [`PracticeTopics.tsx`](PracticeTopics.tsx) | Mục "Luyện chủ đề yếu" trên trang kết quả (4.4): tải các kỹ năng làm kém của phiên, nút "Luyện chủ đề này" tạo phiên mới tập trung vào kỹ năng đó; chủ đề chưa đủ câu thì gợi ý chủ đề gần. |
| [`PracticeTopics.test.tsx`](PracticeTopics.test.tsx) | Kiểm thử mục "Luyện chủ đề yếu": tạo phiên với focusSkillIds rồi vào phòng; thiếu câu thì gợi ý chủ đề gần; không có chủ đề / API lỗi thì ẩn; tạo lỗi thì hiện lỗi. |
| [`TopicProgressChart.tsx`](TopicProgressChart.tsx) | Biểu đồ so điểm chủ đề giữa các lần luyện (4.4): số nổi bật (điểm lần này, tăng / giảm so với lần trước) và biểu đồ cột điểm TB qua tối đa 5 lần gần nhất. |
| [`TopicProgressChart.test.tsx`](TopicProgressChart.test.tsx) | Kiểm thử biểu đồ so điểm chủ đề: số nổi bật, mũi tên tăng / giảm, bảng cho trình đọc màn hình, lần đầu, ẩn khi không có số liệu / API lỗi. |
