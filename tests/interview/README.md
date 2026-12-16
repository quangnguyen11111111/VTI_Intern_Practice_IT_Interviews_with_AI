# `tests/interview/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test vòng đời phiên phỏng vấn và hội thoại theo lượt.

## Các file

| File | Tác dụng |
|---|---|
| [`answer-assessor-misconception.unit.test.ts`](answer-assessor-misconception.unit.test.ts) | Kiểm thử F-01 phần 2 trên 45 câu C2: câu đủ từ khoá nhưng nói sai bị nhận ra và không STRONG; câu đúng diễn đạt khác ≥ OK và ≥ 2/3 ý; đáp án mẫu không bị bắt nhầm; phủ định không bị bắt nhầm. |
| [`answer-assessor-trick.unit.test.ts`](answer-assessor-trick.unit.test.ts) | Kiểm thử H1: câu trả lời "lừa" (lặp câu hỏi, nói chung chung, nói lặp cho dài) phải ra WEAK; câu đúng ngắn gọn không bị phạt. Dùng câu thật của ngân hàng C2. |
| [`conversation-turn-logic.unit.test.ts`](conversation-turn-logic.unit.test.ts) | Kiểm thử logic chấm từng lượt và quyết định câu tiếp theo. |
| [`conversation-turns.integration.test.ts`](conversation-turns.integration.test.ts) | Kiểm thử API phỏng vấn hội thoại theo lượt (có luồng hỏi lại CLARIFY-1). |
| [`clarification.unit.test.ts`](clarification.unit.test.ts) | CLARIFY-1: nhận diện câu hỏi lại / xin đáp án, hậu kiểm chống lộ ý chính, các nhánh của respondToClarification. |
| [`closing-responder.unit.test.ts`](closing-responder.unit.test.ts) | CLOSE-1: luật "không có câu hỏi" 0 token, hậu kiểm chống bịa (số liệu, nhận xét kết quả), các nhánh AI / lỗi / tắt, prompt chỉ mang thông tin JD. |
| [`off-topic-redirect.unit.test.ts`](off-topic-redirect.unit.test.ts) | REDIRECT-1: bộ lọc lạc đề 0 token, các nhánh AI (OFF_TOPIC / PARTIAL / lỗi / cầu dao), prompt kiểm tra lạc đề, lần kéo lại không tính lượt hỏi lại. |
| [`demonstrated-skill-detector.unit.test.ts`](demonstrated-skill-detector.unit.test.ts) | Kiểm thử phát hiện kỹ năng thể hiện qua câu trả lời. |
| [`skill-evidence.unit.test.ts`](skill-evidence.unit.test.ts) | Kiểm thử F-03: CONFIRMED / INFLATED / HIDDEN theo chất lượng câu trả lời và kỹ năng CV, gồm các ca tái hiện trong báo cáo kiểm thử 26/11 (P4, Docker sai, chép câu hỏi). |
| [`jd-snapshot.integration.test.ts`](jd-snapshot.integration.test.ts) | Kiểm thử 4.5: tạo phiên JD+CV chụp yêu cầu JD vào setupData.jdSnapshot; chấm điểm dùng bản chụp nên xoá / sửa JD sau đó không mất ngữ cảnh; phiên cũ vẫn tra JD sống. |
| [`key-point-review.integration.test.ts`](key-point-review.integration.test.ts) | Kiểm thử Phase 4 "ý chính đạt / thiếu": GET /interviews/:id trả `keyPointReview` cho từng câu CHỈ khi phiên COMPLETED; không lộ alias / nhãn trước khi chấm; cùng quy tắc so khớp với AnswerAssessor. SCORE-1: `scoreCheckFlag` chỉ gắn câu lệch mạnh. |
| [`score-cross-check.unit.test.ts`](score-cross-check.unit.test.ts) | Kiểm thử SCORE-1 kiểm chéo điểm AI: hai loại cờ, ngưỡng, câu không kiểm được → null, tỉ lệ ý chính theo trọng số, đếm cờ cả buổi. |
| [`evaluation-cache.integration.test.ts`](evaluation-cache.integration.test.ts) | Kiểm thử SCORE-1 bộ đệm kết quả chấm: khoá không phụ thuộc id câu nhưng đổi khi nội dung / prompt / model đổi; đọc lại cho id câu mới; tách theo người dùng; hết hạn thì bỏ; không lưu câu trả lời thô. |
| [`learning-path.unit.test.ts`](learning-path.unit.test.ts) | Kiểm thử lộ trình học 0 token (P5-2): ngưỡng ưu tiên theo điểm trung bình kỹ năng, gợi ý nêu ý chính còn thiếu / nói sai, hợp nhất với kế hoạch học của Fit, thứ tự và giới hạn số mục. |
| [`learning-path.integration.test.ts`](learning-path.integration.test.ts) | Kiểm thử loadLearningPath (P5-2) trên MongoDB thật: kỹ năng lấy từ câu (hoặc câu trong kho), ý chính còn thiếu tính từ câu trả lời, gộp learningPlan của FitAssessment, lỗi DB → lộ trình rỗng. |
| [`interview-analytics.integration.test.ts`](interview-analytics.integration.test.ts) | Kiểm thử API thống kê phỏng vấn. |
| [`interview-concurrency.integration.test.ts`](interview-concurrency.integration.test.ts) | Kiểm thử chống ghi đè khi nhiều request đồng thời (optimistic locking, idempotency). |
| [`interview-generation-blockers.unit.test.ts`](interview-generation-blockers.unit.test.ts) | Kiểm thử các trường hợp chặn sinh câu hỏi. |
| [`evaluation-retry.integration.test.ts`](evaluation-retry.integration.test.ts) | Kiểm thử C1: chấm lỗi → FAILED giữ bản nộp + điểm sơ bộ; POST /evaluation/retry chấm lại → COMPLETED; idempotency, 409, 403, giới hạn 3 lần / 24 giờ. |
| [`provisional-evaluation.unit.test.ts`](provisional-evaluation.unit.test.ts) | Kiểm thử hàm điểm sơ bộ 0 token: điểm câu = độ phủ × 10, câu bỏ trống = 0, trọng số giai đoạn. |
| [`interview-scoring.unit.test.ts`](interview-scoring.unit.test.ts) | Kiểm thử công thức điểm tổng theo giai đoạn, câu bỏ trống = 0, 4 chiều mâu thuẫn bị từ chối và được thử lại. |
| [`interview-history.integration.test.ts`](interview-history.integration.test.ts) | Kiểm thử API lịch sử phỏng vấn. |
| [`practice-topics.integration.test.ts`](practice-topics.integration.test.ts) | Kiểm thử 4.4: GET /practice-topics (chủ đề yếu, đếm câu trong kho, gợi ý chủ đề gần, 409/403), POST /interviews kèm focusSkillIds (đủ câu → 201, thiếu → 409, kèm Fit → 400), loadFocusAwareCandidates, GET /topic-progress (điểm chủ đề qua các lần, delta, 5 lần gần nhất, 409/403). |
| [`session-abandon.integration.test.ts`](session-abandon.integration.test.ts) | Kiểm thử M2: bỏ phiên (POST /abandon → ABANDONED + mốc retention), kết thúc sớm và chấm phần đã trả lời (≥ 2 câu chính, bỏ câu đang hỏi, không vào analytics), chống gửi lặp, 409/403/400, job đóng phiên không hoạt động (CAS theo version), log số đếm. |
