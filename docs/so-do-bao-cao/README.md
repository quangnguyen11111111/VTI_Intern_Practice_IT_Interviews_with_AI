# `docs/so-do-bao-cao/` – Sơ đồ cho báo cáo đồ án tốt nghiệp

**Thư mục này để làm gì:** chứa mã nguồn và ảnh xuất của các sơ đồ trong báo cáo ĐATN. Danh sách sơ đồ cần vẽ và lý do chọn: [../danh-sach-so-do-bao-cao-datn.md](../danh-sach-so-do-bao-cao-datn.md). Mã nguồn là bản gốc: `.puml` (PlantUML) cho trạng thái và ERD, `.mjs` (đặc tả toạ độ, đường nối thẳng) cho use case. Ảnh trong `out/` sinh lại được bất cứ lúc nào.

| File / thư mục | Tác dụng |
|---|---|
| [_style.iuml](_style.iuml) | Định dạng dùng chung cho mọi sơ đồ: nền trắng, đơn sắc, Times New Roman, Consolas cho mã kỹ thuật; dịch từ profile `diagram-design` "do-an-tot-nghiep" |
| [use-case/](use-case/README.md) | Biểu đồ use case H3.2 – H3.9 (mục 3.2 của báo cáo); vẽ bằng công cụ riêng `_ve-use-case.mjs` để mọi đường nối là đoạn thẳng |
| [trang-thai/](trang-thai/README.md) | Biểu đồ trạng thái H3.10 – H3.16b (H3.16 tách thành 16a chính sách chấm, 16b khung đề) kèm bảng mô tả và bảng chuyển trạng thái (mục 3.4) |
| [erd/](erd/README.md) | Sơ đồ thực thể – quan hệ H3.41 – H3.47b (mức logic, MongoDB) kèm danh sách collection và bảng mô tả trường (mục 3.8) |
| [video/](video/README.md) | Video thuyết minh từng sơ đồ (giọng Việt, camera phóng vào phần đang nói, code trích nguyên văn, kết luận khớp / lệch) để chủ dự án nghe và kiểm tra |
| [review-logic-nghiep-vu-2026-12-23.md](review-logic-nghiep-vu-2026-12-23.md) | Tự review logic nghiệp vụ cả ba nhóm sơ đồ, đối chiếu code, chấm điểm lại; danh sách lỗi chờ duyệt trước khi sửa |

## Render lại ảnh

**Use case:** `cd use-case && node _ve-use-case.mjs` (cần Node.js và Chrome hoặc Edge; chi tiết ở [use-case/README.md](use-case/README.md)).

**Trạng thái, ERD:** cần Docker (image `plantuml/plantuml`). Chạy trong thư mục này bằng Git Bash. Thư mục phông của Windows được gắn vào container để chữ tiếng Việt hiển thị đúng Times New Roman:

```bash
# -w /data/trang-thai hoặc /data/erd: chọn thư mục sơ đồ cần render
MSYS_NO_PATHCONV=1 docker run --rm \
  -v "C:/Windows/Fonts:/usr/share/fonts/truetype/win:ro" \
  -v "$(pwd -W):/data" -w /data/trang-thai \
  plantuml/plantuml -charset UTF-8 -tpng -o out "*.puml"
# đổi -tpng thành -tsvg để xuất SVG (chèn Word nét hơn)
```

Không dán mã lên máy chủ render công cộng (plantuml.com, kroki.io).

## Quy ước chung

- Không đặt tiêu đề trong hình: chú thích "Hình 3.x. …" nằm trong báo cáo.
- Đúng một phần tử nhấn mạnh (viền đậm) mỗi hình: use case trung tâm của nhóm.
- Hình vẽ đúng thiết kế nghiệp vụ, không đánh dấu `«planned»`; chỗ mã nguồn chưa theo kịp ghi ở bảng chênh lệch mục 7 của danh sách sơ đồ (quy ước từ 23/12/2026).
- Chỉ người hoặc hệ thống có mục tiêu nghiệp vụ mới là tác nhân; tác vụ định kỳ là quy tắc nghiệp vụ, không vẽ tác nhân thời gian.
- Tác nhân chính bên trái, hệ thống ngoài (`«system»`) bên phải, trừ khi phải đặt chỗ khác để đường nối không cắt nhau.
- Biểu đồ use case: mọi đường nối là một đoạn thẳng, không cong, không gấp khúc, không cắt nhau (từ 23/12/2026).
- ERD: ô viền đứt `«nhúng»` là tài liệu nhúng; ô nền xám `«nhóm khác»` là thực thể vẽ chi tiết ở hình nhóm khác.
