# `src/services/selection/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** CHỌN CÂU HỎI cho phiên phỏng vấn: lọc ngân hàng câu hỏi theo JD/CV, xếp hạng, lập kế hoạch 5 giai đoạn, lập lại kế hoạch theo câu trả lời, câu hỏi dự phòng khi AI lỗi.

## Các file

| File | Tác dụng |
|---|---|
| [`AdaptivePlanner.ts`](AdaptivePlanner.ts) | SessionPlan thích ứng: `createInitialPlan`, `replan` (điều chỉnh độ khó), `resolveNext`. |
| [`AdaptiveQuestionPicker.ts`](AdaptiveQuestionPicker.ts) | Phỏng vấn hội thoại: chọn TRỄ một câu trong kho cho lượt kế tiếp, dựa trên tín hiệu từ câu trả lời trước (độ khó đã điều chỉnh, kỹ năng đã thể hiện / khai không đúng). 0 token; trả null nếu kho cạn để nơi gọi dùng câu dự phòng. |
| [`CvGroundedQuestionBuilder.ts`](CvGroundedQuestionBuilder.ts) | Sinh câu hỏi từ projects/experiences trong CV, 0 token (fallback khi AI lỗi). |
| [`difficulty-mapping.ts`](difficulty-mapping.ts) | Chuyển Easy/Medium/Hard ↔ độ khó số (không phụ thuộc DI). |
| [`edited-cv.ts`](edited-cv.ts) | Dựng "CV dùng để phỏng vấn" từ hồ sơ CV gốc + bản "CV theo JD" người dùng đã sửa (MATCH-4), 0 token. So bản đã lưu với bản nháp đầu (buildInitialDraft) rồi chỉ áp phần KHÁC nhau: chưa sửa gì thì CV y như gốc. Câu đề xuất chưa Giữ không tính (MATCH-6). |
| [`InterviewPlanBuilder.ts`](InterviewPlanBuilder.ts) | Kế hoạch 5 giai đoạn khi có JD+CV: OPENING → CV_DEEP_DIVE → JD_TECHNICAL ×2 → SCENARIO (hàm thuần). |
| [`InterviewSetupSuggestionService.ts`](InterviewSetupSuggestionService.ts) | Gợi ý chức danh/trình độ/công nghệ/chế độ từ FitAssessment cho bước chọn chế độ của setup; công nghệ JD cần mà CV đã có xếp trước, công nghệ CV còn thiếu xếp sau và được đánh dấu (TECH-2). Người dùng đã sửa CV theo JD này thì xét bản đã sửa (MATCH-4). |
| [`JdCvSessionSelector.ts`](JdCvSessionSelector.ts) | Chọn câu hỏi cho phiên có JD + CV: lập kế hoạch theo giai đoạn (mở đầu → dự án CV → kỹ thuật JD → tình huống); câu kỹ thuật lấy từ ngân hàng lọc theo kỹ năng JD; câu mở đầu/dự án/tình huống do AI cá nhân hoá trong MỘT lần gọi (AI lỗi → câu mẫu, 0 token). Ô dự án CV ưu tiên câu ứng viên vừa viết thêm trong "CV theo JD" về kỹ năng JD cần (MATCH-4). |
| [`question-briefing.ts`](question-briefing.ts) | Ghép thông tin JD/CV thành đoạn văn bản ngắn (briefing) làm ngữ cảnh cho AI sinh / cá nhân hoá câu hỏi. Không chứa dữ liệu cá nhân của ứng viên. |
| [`QuestionSelectionService.ts`](QuestionSelectionService.ts) | Điểm vào chọn câu hỏi cho một phiên phỏng vấn. selectForSession: luồng thủ công lọc ngân hàng theo role/level/tech + blueprint với các tầng dự phòng (nới độ khó → câu từ CV → level lân cận → AI draft → cảnh báo); phiên có JD+CV giao cho JdCvSessionSelector. Phiên hội thoại chọn câu từng lượt qua pickAdaptiveBankQuestion (AdaptiveQuestionPicker). Đọc dữ liệu qua SelectionDataLoader. |
| [`selection-helpers.ts`](selection-helpers.ts) | Hằng số và hàm thuần (không I/O) dùng chung khi chọn câu hỏi: nhãn ngữ cảnh song ngữ, blueprint mặc định và co giãn blueprint về QUESTION_COUNT, chuyển câu trong kho sang ứng viên của engine, độ khó trung bình, kiểm tra độ phủ công nghệ. |
| [`SelectionDataLoader.ts`](SelectionDataLoader.ts) | Đọc dữ liệu đầu vào cho việc chọn câu hỏi: ngữ cảnh JD/CV/Fit (kỹ năng JD, kỹ năng CV, lỗ hổng), tên kỹ năng, mức phạt câu đã hỏi gần đây, cấp độ lân cận, độ khó theo cấp độ, câu hỏi nối tiếp của câu trong kho. CV lấy theo bản "CV theo JD" đã sửa nếu có (edited-cv.ts, MATCH-4). Chỉ đọc DB, không quyết định chọn câu nào. |
| [`SelectionEngine.ts`](SelectionEngine.ts) | Chấm/xếp hạng ứng viên câu hỏi, tham lam theo slot với 4 pha nới lỏng ràng buộc. |
| [`types.ts`](types.ts) | Kiểu `SelectedQuestion`, slot kế hoạch… |
| [`UserSkillProfileService.ts`](UserSkillProfileService.ts) | Bản đồ điểm yếu kỹ năng từ lịch sử phiên của user (ưu tiên hỏi lại). |
| [`focus-topic.ts`](focus-topic.ts) | "Luyện chủ đề này" (4.4): lấy câu trong kho thuộc kỹ năng được chọn (`setupData.focusSkillIds`), không đủ câu thì nới về bộ lọc thường để phiên vẫn đủ 5 chủ đề; đếm câu dùng được của một chủ đề. |
