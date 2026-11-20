# Phạm vi dự án

Hệ thống "Luyện phỏng vấn IT bằng AI" bao gồm các chức năng chính sau:

- **Quản lý người dùng:** Đăng ký, đăng nhập, hồ sơ cá nhân
- **Đối chiếu CV với JD:** Trích xuất kỹ năng từ CV và JD, tính độ phù hợp (matching) làm cổng vào phỏng vấn
- **Ngân hàng câu hỏi:** Theo vị trí IT, cấp độ kinh nghiệm (fresher, junior, senior) — phủ đầy đủ ở 3 vị trí Frontend / Backend / Tester (× 3 cấp độ); các vị trí còn lại trong danh mục chỉ chọn được ở luồng nhập JD/CV thủ công (MANUAL), kèm cảnh báo "chưa có ngân hàng câu hỏi, phiên này dùng câu do AI sinh"
- **Phỏng vấn AI:** Giao tiếp qua text, AI đóng vai trò người phỏng vấn đưa ra các câu hỏi nhận diện câu trả lời và chấm điểm
- **Báo cáo và đánh giá:** Phân tích kỹ năng, điểm mạnh yếu, gợi ý cải thiện

---

## Cập nhật 13/10/2026

Theo `docs/danh-gia-de-xuat-vs-hien-trang.md` (mục 2.3, quyết định R1 & R2) và `docs/ke-hoach-phase-checklist.md` (P0-15, P0-16):

1. Bổ sung chức năng "Đối chiếu CV với JD" — đây là MỞ RỘNG phạm vi so với đề cương gốc đã duyệt (đề cương gốc chỉ có 4 mục: quản lý người dùng, ngân hàng câu hỏi, phỏng vấn AI, báo cáo đánh giá).
2. Chốt: ngân hàng câu hỏi + blueprint + rubric chỉ phủ 3 vị trí Frontend / Backend / Tester × 3 cấp độ. 11 vị trí còn lại (trong danh mục role đang seed) vẫn chọn được ở luồng MANUAL nhưng hiển thị cảnh báo thiếu ngân hàng câu hỏi.

✅ **TRẠNG THÁI: ĐÃ DUYỆT** ngày 13/10/2026 — người hướng dẫn đã xác nhận mở rộng phạm vi (mục 1) và chốt giới hạn 3 vị trí (mục 2) ở trên. Có thể bắt đầu code các phần phụ thuộc (CV upload/Intake, FitEngine, thu hẹp ngân hàng câu hỏi về 3 role).

> Ghi chú: file này trước đây là `docs/Phạm vi dự án.text`, đổi sang Markdown ngày 20/11/2026, nội dung giữ nguyên (chỉ sửa lỗi gõ "câi hỏi" → "câu hỏi").
