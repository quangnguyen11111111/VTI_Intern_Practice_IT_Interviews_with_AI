# `tests/selection/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test chọn câu hỏi và lập kế hoạch phỏng vấn.

## Các file

| File | Tác dụng |
|---|---|
| [`adaptive-planner.unit.test.ts`](adaptive-planner.unit.test.ts) | Kiểm thử lập lại kế hoạch câu hỏi theo câu trả lời. |
| [`cv-grounded-question-builder.unit.test.ts`](cv-grounded-question-builder.unit.test.ts) | Kiểm thử tạo câu hỏi từ CV khi không có AI. |
| [`edited-cv.unit.test.ts`](edited-cv.unit.test.ts) | Kiểm thử dựng "CV dùng để phỏng vấn" từ hồ sơ gốc + bản CV theo JD đã sửa (MATCH-4). |
| [`interview-jd-cv-plan.unit.test.ts`](interview-jd-cv-plan.unit.test.ts) | Kiểm thử kế hoạch 5 giai đoạn của phiên phỏng vấn theo JD + CV. |
| [`question-selection-service.integration.test.ts`](question-selection-service.integration.test.ts) | Kiểm thử chọn câu hỏi từ ngân hàng cho một phiên. |
| [`selection-engine.unit.test.ts`](selection-engine.unit.test.ts) | Kiểm thử chấm điểm và xếp hạng câu hỏi ứng viên. |
| [`user-skill-profile-service.unit.test.ts`](user-skill-profile-service.unit.test.ts) | Kiểm thử hồ sơ kỹ năng của người dùng qua các phiên. |
