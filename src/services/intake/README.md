# `src/services/intake/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Tiếp nhận JD/CV: kiểm tra file có đọc được không, làm sạch thông tin cá nhân, bóc tách thành dữ liệu có cấu trúc (cache theo hash).

## Các file

| File | Tác dụng |
|---|---|
| [`CvSanitizer.ts`](CvSanitizer.ts) | Xoá thông tin liên hệ/PII, cắt độ dài trước khi gửi AI. |
| [`DocumentExtractionService.ts`](DocumentExtractionService.ts) | Bóc tách CandidateProfile/JobRequirementProfile: parse file (worker cô lập) → ParseQualityGuard → CvSanitizer → AI extraction (hoặc LEXICAL fallback) → SkillNormalizer; cache theo `sourceHash`. |
| [`ParseQualityGuard.ts`](ParseQualityGuard.ts) | Từ chối file xấu trước khi gọi AI (CV_NO_TEXT_LAYER, CV_UNREADABLE, CV_LAYOUT_COMPLEX, CV_NOT_A_CV). |
