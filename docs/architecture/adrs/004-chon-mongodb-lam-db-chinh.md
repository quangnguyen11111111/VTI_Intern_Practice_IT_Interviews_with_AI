# ADR 004: Lựa chọn MongoDB làm Database chính

> Trước đây là `docs/adr/adr-001(lựa chọn mongoDB làm db chính).text`. Được đánh số lại 004 khi gộp hai thư mục ADR (20/11/2026), nội dung giữ nguyên.

## Ngữ cảnh (Context)
Dữ liệu câu hỏi, bài test và log hội thoại AI có tính phi cấu trúc cao, schema có thể thay đổi liên tục.

## Quyết định (Decision)
Lựa chọn MongoDB làm Database chính.

## Hệ quả (Consequences)
- **Ưu điểm:**
  - Dễ dàng thay đổi schema
  - Dễ dàng mở rộng
  - Dễ dàng tích hợp với các service khác
- **Nhược điểm:**
  - Dễ dàng thay đổi schema
  - Dễ dàng mở rộng
  - Dễ dàng tích hợp với các service khác

> ⚠️ Ghi chú khi chuyển định dạng: mục "Nhược điểm" trong bản gốc đang chép trùng mục "Ưu điểm", cần viết lại. Gợi ý: không có ràng buộc khoá ngoại/JOIN như SQL; transaction bắt buộc chạy Replica Set; dễ phình dữ liệu nếu không kiểm soát schema.
