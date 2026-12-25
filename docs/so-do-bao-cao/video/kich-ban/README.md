# `video/kich-ban/` – Kịch bản video thuyết minh

**Thư mục này để làm gì:** mỗi file là kịch bản cho một video: danh sách bước, mỗi bước có lời đọc, phần tử sơ đồ cần làm nổi bật, đoạn code đối chiếu và kết luận. Dựng bằng `node _lam-video.mjs kich-ban/<file>.mjs [file khác...]` (chạy trong `video/`; nhiều file thì quay lần lượt). Tất cả đối chiếu code ngày 23/12/2026, trên thư mục làm việc (gồm thay đổi DATA-1 chưa commit).

| File | Sơ đồ |
|---|---|
| [H3-02-use-case-tong-quat.mjs](H3-02-use-case-tong-quat.mjs) | H3.2 Use case tổng quát |
| [H3-03-use-case-tai-khoan.mjs](H3-03-use-case-tai-khoan.mjs) | H3.3 Use case tài khoản |
| [H3-04-use-case-jd-cv.mjs](H3-04-use-case-jd-cv.mjs) | H3.4 Use case quản lý JD, CV |
| [H3-05-use-case-doi-chieu-cv-theo-jd.mjs](H3-05-use-case-doi-chieu-cv-theo-jd.mjs) | H3.5 Use case đối chiếu và CV theo JD |
| [H3-06a-use-case-thiet-lap-buoi.mjs](H3-06a-use-case-thiet-lap-buoi.mjs) | H3.6a Use case thiết lập buổi phỏng vấn |
| [H3-06b-use-case-tham-gia-buoi.mjs](H3-06b-use-case-tham-gia-buoi.mjs) | H3.6b Use case tham gia buổi phỏng vấn |
| [H3-07-use-case-ket-qua-tien-bo.mjs](H3-07-use-case-ket-qua-tien-bo.mjs) | H3.7 Use case kết quả và tiến bộ |
| [H3-08-use-case-quan-tri-noi-dung.mjs](H3-08-use-case-quan-tri-noi-dung.mjs) | H3.8 Use case quản trị nội dung |
| [H3-09-use-case-quan-tri-nguoi-dung.mjs](H3-09-use-case-quan-tri-nguoi-dung.mjs) | H3.9 Use case quản trị người dùng |
| [H3-10-buoi-phong-van.mjs](H3-10-buoi-phong-van.mjs) | H3.10 Trạng thái buổi phỏng vấn |
| [H3-11-cau-hoi-trong-buoi.mjs](H3-11-cau-hoi-trong-buoi.mjs) | H3.11 Trạng thái câu hỏi trong buổi |
| [H3-12-tai-lieu-jd-cv.mjs](H3-12-tai-lieu-jd-cv.mjs) | H3.12 Trạng thái tài liệu JD, CV |
| [H3-13-de-xuat-sua-cv.mjs](H3-13-de-xuat-sua-cv.mjs) | H3.13 Trạng thái đề xuất sửa CV |
| [H3-14-cau-hoi-ngan-hang.mjs](H3-14-cau-hoi-ngan-hang.mjs) | H3.14 Trạng thái câu hỏi ngân hàng |
| [H3-15-ky-nang.mjs](H3-15-ky-nang.mjs) | H3.15 Trạng thái kỹ năng |
| [H3-16a-chinh-sach-cham-do-phu-hop.mjs](H3-16a-chinh-sach-cham-do-phu-hop.mjs) | H3.16a Trạng thái chính sách chấm độ phù hợp |
| [H3-16b-khung-de-phong-van.mjs](H3-16b-khung-de-phong-van.mjs) | H3.16b Trạng thái khung đề phỏng vấn |
| [H3-41-erd-tong-quan.mjs](H3-41-erd-tong-quan.mjs) | H3.41 ERD tổng quan |
| [H3-42-erd-nguoi-dung-bao-mat.mjs](H3-42-erd-nguoi-dung-bao-mat.mjs) | H3.42 ERD người dùng và bảo mật |
| [H3-43-erd-danh-muc-ky-nang.mjs](H3-43-erd-danh-muc-ky-nang.mjs) | H3.43 ERD danh mục và kỹ năng |
| [H3-44a-erd-ho-so-jd-cv.mjs](H3-44a-erd-ho-so-jd-cv.mjs) | H3.44a ERD hồ sơ JD, CV |
| [H3-44b-erd-doi-chieu-cv-jd.mjs](H3-44b-erd-doi-chieu-cv-jd.mjs) | H3.44b ERD đối chiếu CV và JD |
| [H3-45-erd-ngan-hang-cau-hoi.mjs](H3-45-erd-ngan-hang-cau-hoi.mjs) | H3.45 ERD ngân hàng câu hỏi |
| [H3-46-erd-buoi-phong-van.mjs](H3-46-erd-buoi-phong-van.mjs) | H3.46 ERD buổi phỏng vấn |
| [H3-47a-erd-xu-ly-tin-cay.mjs](H3-47a-erd-xu-ly-tin-cay.mjs) | H3.47a ERD xử lý tin cậy |
| [H3-47b-erd-han-muc-ngay.mjs](H3-47b-erd-han-muc-ngay.mjs) | H3.47b ERD hạn mức ngày |

## Cấu trúc một bước

| Trường | Ý nghĩa |
|---|---|
| `phan` | Tên phần, hiện ở góc trên bên phải |
| `noi` | Lời đọc; cũng là phụ đề. Viết số và thuật ngữ bằng chữ Việt để giọng đọc phát âm đúng |
| `nut` | Phần tử cần làm nổi bật: tên trong `.puml` (bí danh của trạng thái / thực thể, mã use case như `U1`, tác nhân như `Candidate`), chữ in đậm của trạng thái không có bí danh, hoặc tiêu đề nhóm (package) |
| `duong` | Mũi tên cần làm nổi bật: `'NGUỒN>ĐÍCH'`; `'*'` điểm đầu, `'$'` điểm kết thúc, `'#2'` mũi tên thứ hai cùng cặp |
| `chay` | Mũi tên có chấm cam chạy dọc theo |
| `ket` | `khop` / `mot-phan` / `sai` / `chua-co` |
| `loi` | Mã lỗi trong file review (ví dụ `S3`) hoặc mã chênh lệch ERD (`E-02`) |
| `code` | `{ file, tu, den }`: đường dẫn tính từ thư mục gốc workspace, số dòng đầu và cuối |
| `bang` | Bảng kết luận: mỗi dòng `[việc, ket, mã lỗi?]` |

Không bước nào có `nut` / `duong` thì camera hiện toàn bộ sơ đồ. Tên không có trên sơ đồ thì lệnh dựng báo lỗi, không quay sai.
