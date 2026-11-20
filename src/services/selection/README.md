# `src/services/selection/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** CHỌN CÂU HỎI cho phiên phỏng vấn: lọc ngân hàng câu hỏi theo JD/CV, xếp hạng, lập kế hoạch 5 giai đoạn, lập lại kế hoạch theo câu trả lời, câu hỏi dự phòng khi AI lỗi.

## Các file

| File | Tác dụng |
|---|---|
| [`AdaptivePlanner.ts`](AdaptivePlanner.ts) | SessionPlan thích ứng: `createInitialPlan`, `replan` (điều chỉnh độ khó), `resolveNext`. |
| [`CvGroundedQuestionBuilder.ts`](CvGroundedQuestionBuilder.ts) | Sinh câu hỏi từ projects/experiences trong CV, 0 token (fallback khi AI lỗi). |
| [`difficulty-mapping.ts`](difficulty-mapping.ts) | Chuyển Easy/Medium/Hard ↔ độ khó số (không phụ thuộc DI). |
| [`InterviewPlanBuilder.ts`](InterviewPlanBuilder.ts) | Kế hoạch 5 giai đoạn khi có JD+CV: OPENING → CV_DEEP_DIVE → JD_TECHNICAL ×2 → SCENARIO (hàm thuần). |
| [`InterviewSetupSuggestionService.ts`](InterviewSetupSuggestionService.ts) | Gợi ý chức danh/trình độ/công nghệ/chế độ từ FitAssessment cho bước 4 setup. |
| [`QuestionSelectionService.ts`](QuestionSelectionService.ts) | Chọn câu hỏi cho phiên: `selectForSession` (lọc ngân hàng theo role/level/tech/skill, blueprint, tầng fallback B1–B6: bank → CV-grounded → AI draft), phiên JD+CV, `pickAdaptiveBankQuestion`, `loadBankFollowUps`. |
| [`SelectionEngine.ts`](SelectionEngine.ts) | Chấm/xếp hạng ứng viên câu hỏi, tham lam theo slot với 4 pha nới lỏng ràng buộc. |
| [`types.ts`](types.ts) | Kiểu `SelectedQuestion`, slot kế hoạch… |
| [`UserSkillProfileService.ts`](UserSkillProfileService.ts) | Bản đồ điểm yếu kỹ năng từ lịch sử phiên của user (ưu tiên hỏi lại). |
