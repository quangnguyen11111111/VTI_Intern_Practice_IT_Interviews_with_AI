# `src/services/intake/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Tiếp nhận JD/CV: kiểm tra file có đọc được không, làm sạch thông tin cá nhân, bóc tách thành dữ liệu có cấu trúc (cache theo hash).

## Các file

| File | Tác dụng |
|---|---|
| [`CvSanitizer.ts`](CvSanitizer.ts) | Xoá thông tin liên hệ/PII, cắt độ dài trước khi gửi AI. |
| [`DocumentKindClassifier.ts`](DocumentKindClassifier.ts) | Chấm điểm 0 token "văn bản này giống CV hay giống JD" bằng tiêu đề mục và cụm từ đặc trưng, để ParseQualityGuard từ chối file không phải CV/JD hoặc bị tải nhầm ô (CV ↔ JD) trước khi gọi AI. |
| [`cv-sections.ts`](cv-sections.ts) | F-05, 0 token: chia chữ CV thành từng dòng kèm mục chứa nó (Kỹ năng / Kinh nghiệm / Dự án / Học vấn / Chứng chỉ / khác) theo tiêu đề mục, và chọn nguồn kỹ năng cho bản LEXICAL (`lexicalSkillSource`): kỹ năng chỉ ở mục Kỹ năng là "chỉ được liệt kê". Dùng chung mẫu tiêu đề `CV_HEADING_PATTERNS` với DocumentKindClassifier. |
| [`DocumentExtractionService.ts`](DocumentExtractionService.ts) | Bóc tách CandidateProfile/JobRequirementProfile: parse file (worker cô lập) → ParseQualityGuard (CV và JD) → CvSanitizer → AI extraction (hoặc LEXICAL fallback) → kiểm loại tài liệu AI khai + nội dung tối thiểu → SkillNormalizer; cache theo `sourceHash`. |
| [`skill-text-verification.ts`](skill-text-verification.ts) | Hậu kiểm kỹ năng AI trích từ CV (H3, 0 token): kỹ năng mà tên/alias của nó (hoặc của một kỹ năng con) không xuất hiện trong chữ của CV bị đánh dấu `textVerified: false` và giảm bằng chứng trước khi vào Fit. |
| [`skill-usage.ts`](skill-usage.ts) | FITYEARS-1 (0 token): tính số năm dùng, năm dùng gần nhất của từng kỹ năng và tổng số năm kinh nghiệm từ mốc năm các mục kinh nghiệm (`toYear` null = năm hiện tại), thay cho số AI tự đoán; và tìm kỹ năng được dùng trong kinh nghiệm / dự án (để tính `strength` đúng thiết kế §8.2). |
| [`ParseQualityGuard.ts`](ParseQualityGuard.ts) | Từ chối file xấu hoặc sai loại trước khi gọi AI: CV (CV_NO_TEXT_LAYER, CV_UNREADABLE, CV_LAYOUT_COMPLEX, CV_NOT_A_CV, CV_LOOKS_LIKE_JD) và JD (JD_NO_TEXT_LAYER, JD_UNREADABLE, JD_NOT_A_JD, JD_LOOKS_LIKE_CV); loại tài liệu chấm bằng DocumentKindClassifier (0 token). |
