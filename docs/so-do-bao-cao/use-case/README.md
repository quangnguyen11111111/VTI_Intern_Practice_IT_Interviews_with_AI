# `so-do-bao-cao/use-case/` – Biểu đồ use case (mục 3.2 báo cáo)

**Thư mục này để làm gì:** 9 biểu đồ use case của báo cáo ĐATN: 1 tổng quát + 8 phân rã. Góc nhìn: **nghiệp vụ thiết kế**. Hình vẽ theo nghiệp vụ đúng thực tế; mã nguồn đi theo thiết kế, chỗ mã nguồn chưa khớp ghi ở bảng chênh lệch (mục 7 của [danh-sach-so-do-bao-cao-datn.md](../../danh-sach-so-do-bao-cao-datn.md)), không đánh dấu trong hình. Lập 22/12/2026, làm lại 23/12/2026 (gom tác nhân; vẽ lại với đường nối thẳng).

| File | Mã | Nội dung |
|---|---|---|
| [H3-02-use-case-tong-quat.mjs](H3-02-use-case-tong-quat.mjs) | H3.2 | Tổng quát: 7 nhóm chức năng, 2 tác nhân chính, 2 hệ thống ngoài |
| [H3-03-use-case-tai-khoan.mjs](H3-03-use-case-tai-khoan.mjs) | H3.3 | Quản lý tài khoản (8 use case) |
| [H3-04-use-case-jd-cv.mjs](H3-04-use-case-jd-cv.mjs) | H3.4 | Quản lý CV và JD (6 use case) |
| [H3-05-use-case-doi-chieu-cv-theo-jd.mjs](H3-05-use-case-doi-chieu-cv-theo-jd.mjs) | H3.5 | Đối chiếu và tối ưu CV theo JD (9 use case) |
| [H3-06a-use-case-thiet-lap-buoi-phong-van.mjs](H3-06a-use-case-thiet-lap-buoi-phong-van.mjs) | H3.6a | Luyện phỏng vấn: thiết lập buổi (5 use case) |
| [H3-06b-use-case-tham-gia-buoi-phong-van.mjs](H3-06b-use-case-tham-gia-buoi-phong-van.mjs) | H3.6b | Luyện phỏng vấn: tham gia buổi (6 use case) |
| [H3-07-use-case-ket-qua-tien-bo.mjs](H3-07-use-case-ket-qua-tien-bo.mjs) | H3.7 | Xem kết quả và theo dõi tiến bộ (6 use case) |
| [H3-08-use-case-quan-tri-noi-dung.mjs](H3-08-use-case-quan-tri-noi-dung.mjs) | H3.8 | Quản trị nội dung phỏng vấn (10 use case) |
| [H3-09-use-case-quan-tri-nguoi-dung-thong-ke.mjs](H3-09-use-case-quan-tri-nguoi-dung-thong-ke.mjs) | H3.9 | Quản trị người dùng và thống kê (4 use case) |
| [_ve-use-case.mjs](_ve-use-case.mjs) | | Công cụ vẽ: đọc các file đặc tả `H3-*.mjs`, sinh SVG + PNG và tự kiểm tra hình học (xem mục "Cách vẽ") |
| `out/*.png`, `out/*.svg` | | Ảnh xuất (PNG 150 dpi). Chèn Word: ưu tiên SVG. Sinh lại được, không sửa tay |

Ghi chú đánh số: cột "Mã" là mã trong danh sách sơ đồ, không phải số hình. Số "Hình 3.x" cuối cùng do chú thích tự động của Word đánh.

## Cách vẽ

Mỗi file `H3-*.mjs` là **đặc tả** của một hình: khung hệ thống, tác nhân, use case (toạ độ px, trục y hướng xuống) và các quan hệ (liên kết, «include», «extend», tổng quát hoá). Vẽ lại tất cả hoặc một hình (Node.js, Chrome hoặc Edge; chạy trong thư mục này):

```bash
node _ve-use-case.mjs          # cả 9 hình
node _ve-use-case.mjs H3-06b   # chỉ một hình
```

Công cụ đo độ rộng chữ từ phông Times New Roman / Consolas của Windows để elip vừa chữ, sinh `out/*.svg` rồi chụp `out/*.png` (150 dpi) bằng Chrome/Edge chạy ngầm. Sau đó công cụ tự kiểm tra và báo lỗi (mã thoát 1) nếu có:

- hai đường nối cắt nhau hoặc chồng nét;
- một đường đi xuyên hoặc sát dưới 6 px một hình không phải đầu mút của nó;
- nhãn «include»/«extend» đè lên đường, hoặc chạm hình khác;
- các hình chồng lên nhau, use case lọt ra ngoài khung, tác nhân chạm khung.

SVG sinh ra dùng cùng quy ước nhóm như PlantUML (`g.entity` có `data-qualified-name` = mã use case / tác nhân, `g.link` kèm chú thích `<!--link A to B-->`, nhãn `g.lbl[data-link]`) để công cụ dựng video ở `../video/` gọi được từng phần tử. Đổi cấu trúc SVG thì kiểm lại video.

Nhãn «include»/«extend» được tự đặt cạnh đường của nó: đặc tả chỉ ghi phía ưu tiên (`'above'`, `'below'`, `'left'`, `'right'`), công cụ thử các vị trí dọc đường và chọn chỗ trống đầu tiên. Đặt `DEBUG=1` để in lý do khi không tìm được chỗ.

**Vì sao không dùng PlantUML cho nhóm này:** PlantUML tự bố cục, nên đường nối luôn cong hoặc gấp khúc ở mép khung hệ thống. Ngày 23/12/2026 đã thử cả bốn kiểu nối (cong, gấp khúc, vuông góc, bố cục ELK), không kiểu nào đạt yêu cầu "đường thẳng, không chồng chéo, không uốn cong". Hai nhóm trạng thái và ERD vẫn dùng PlantUML.

### Quy ước đường nối

- Mỗi đường nối là **một đoạn thẳng**, không cong, không gấp khúc.
- Không hai đường nào cắt nhau. Mọi đường cách hình không phải đầu mút của nó ít nhất 6 px.
- Đường từ tác nhân nối vào nửa elip phía tác nhân. Điểm nối rải dọc thân tác nhân theo thứ tự trên – dưới của use case đích, để các đường không chụm vào một điểm.
- «include»/«extend»: nét đứt, mũi tên mở. Tổng quát hoá: nét liền, tam giác rỗng.

## Tác nhân (bản 23/12/2026)

| Tác nhân | Loại | Ghi chú |
|---|---|---|
| Ứng viên | Chính | Người luyện phỏng vấn. Người chưa có tài khoản đóng vai Ứng viên khi đăng ký |
| Quản trị viên | Chính | Quản lý nội dung, người dùng, xem thống kê |
| Dịch vụ AI | Hệ thống ngoài | Gộp mọi năng lực AI bên ngoài: bóc tách tài liệu, sinh và chấm câu hỏi, gợi ý sửa CV, nhận dạng và tổng hợp giọng nói |
| Dịch vụ đăng nhập Google | Hệ thống ngoài | Nhà cung cấp định danh cho đăng nhập bằng Google |
| Người dùng | Trừu tượng, **chỉ ở H3.3** | Gom các use case tài khoản chung của Ứng viên và Quản trị viên |

**Đã bỏ so với bản 22/12** và lý do:

- **Khách.** Khách chỉ đăng ký, đăng nhập. Trong các hệ thống thực tế, người đăng ký chính là ứng viên tương lai nên gộp vào Ứng viên.
- **Người dùng đã đăng nhập** (ở hình tổng quát). Thay bằng hai đường nối trực tiếp; tác nhân trừu tượng chỉ giữ ở H3.3, nơi nó thực sự giảm số đường.
- **Dịch vụ nhận dạng giọng nói, Dịch vụ tổng hợp giọng nói.** Cùng là năng lực AI bên ngoài nên gộp vào Dịch vụ AI.
- **Máy dựng hình người phỏng vấn ảo.** Máy này do hệ thống tự vận hành, là một thành phần bên trong chứ không phải hệ thống ngoài. Nó sẽ xuất hiện ở sơ đồ kiến trúc và triển khai.
- **Dịch vụ thư điện tử.** Là hạ tầng gửi mã khôi phục, không có mục tiêu nghiệp vụ. Ghi trong đặc tả use case "Khôi phục mật khẩu".
- **Bộ hẹn giờ** (xem mục dưới).

## Bộ hẹn giờ: có tác dụng nghiệp vụ không?

Bộ hẹn giờ chạy ba tác vụ định kỳ. Cả ba đều có giá trị nghiệp vụ, nhưng **không phải mục tiêu của một tác nhân**, nên theo cách làm của các dự án thực tế, chúng được đặc tả thành quy tắc nghiệp vụ và yêu cầu phi chức năng, không vẽ thành use case:

| Tác vụ | Giá trị nghiệp vụ | Ghi ở đâu |
|---|---|---|
| Đóng buổi phỏng vấn bỏ dở quá 24 giờ | Buổi không treo mãi ở trạng thái "đang phỏng vấn"; thống kê không tính buổi dở dang | Quy tắc của use case "Trả lời câu hỏi theo lượt"; sự kiện thời gian `after(24 giờ)` ở Hình H3.10 |
| Gom thuật ngữ chưa khớp thành kỹ năng đề xuất | Cây kỹ năng tự lớn theo JD/CV thực tế, quản trị viên chỉ việc duyệt | Use case "Duyệt kỹ năng được đề xuất" (H3.8); nguồn "hệ thống đề xuất" ở Hình H3.15 |
| Dọn dữ liệu hết hạn lưu trữ | Tuân thủ chính sách lưu trữ dữ liệu cá nhân | Yêu cầu phi chức năng về quyền riêng tư; `docs/data-retention.md` |

## Thuyết minh gợi ý (dùng lại trong báo cáo)

**H3.2 – Tổng quát.** Hệ thống phục vụ hai nhóm người dùng.

- **Ứng viên** đi theo vòng luyện tập: chuẩn bị CV và JD → đối chiếu, tối ưu CV theo JD → luyện phỏng vấn → xem kết quả và theo dõi tiến bộ.
- **Quản trị viên** duy trì nội dung phỏng vấn, quản lý người dùng và theo dõi thống kê.

Dịch vụ AI tham gia vào hầu hết các nhóm, nhưng không tham gia quản lý tài khoản. Dịch vụ đăng nhập Google chỉ phục vụ đăng nhập. Tác nhân này nằm bên trái, sát nhóm tài khoản, để các đường nối không cắt nhau; nhãn `«system»` cho biết đây là hệ thống ngoài. "Luyện phỏng vấn" được nhấn mạnh vì là chức năng cốt lõi.

**H3.3 – Tài khoản.**

- **Dùng chung:** Ứng viên và Quản trị viên kế thừa từ tác nhân trừu tượng "Người dùng" các use case đăng nhập, khôi phục mật khẩu, quản lý thông tin cá nhân (gồm đổi mật khẩu) và đăng xuất.
- **Đăng nhập bằng Google** mở rộng use case Đăng nhập khi người dùng chọn Google.
- **Chỉ Ứng viên:** đăng ký tài khoản, đồng ý cho xử lý dữ liệu CV, và xoá tài khoản cùng toàn bộ dữ liệu. Ba use case này gắn với Ứng viên vì dữ liệu CV thuộc về ứng viên, và hai use case sau xuất phát từ quy định bảo vệ dữ liệu cá nhân.

**H3.4 – CV và JD.** Ứng viên tải CV và JD lên, Dịch vụ AI bóc tách nội dung thành dữ liệu có cấu trúc. "Đồng ý cho xử lý dữ liệu CV" mở rộng use case tải CV khi ứng viên chưa đồng ý. Hạn mức tải mỗi ngày và bước kiểm tra chất lượng tài liệu là quy tắc nghiệp vụ, ghi trong đặc tả.

**H3.5 – Đối chiếu và tối ưu CV theo JD.** Giống các công cụ so khớp CV với JD trên thị trường, hệ thống chấm độ phù hợp không cần AI. AI chỉ được gọi khi ứng viên xin gợi ý sửa. Mọi đề xuất phải được ứng viên Giữ thì mới tính vào điểm ước tính, và CV tối ưu xuất ra DOCX hoặc PDF.

**H3.6a – Thiết lập buổi phỏng vấn.** Có ba cách thiết lập buổi, đều là trường hợp đặc biệt của "Thiết lập buổi phỏng vấn": theo JD và CV, theo vị trí và cấp độ, hoặc luyện lại một chủ đề yếu. Chỉ cách theo JD và CV có bước chọn chế độ luyện.

**H3.6b – Tham gia buổi phỏng vấn.** "Trả lời câu hỏi theo lượt" là use case trung tâm, và Dịch vụ AI nối với chính use case này vì AI đóng vai người phỏng vấn trong suốt buổi. Có bốn use case mở rộng, mỗi cái xảy ra có điều kiện bên trong một lượt và dùng AI qua ngữ cảnh của use case gốc:

- Hỏi lại người phỏng vấn, khi chưa rõ câu hỏi.
- Đặt câu hỏi cho người phỏng vấn, khi đến câu kết.
- Trả lời bằng giọng nói.
- Phỏng vấn qua cuộc gọi video với người phỏng vấn ảo. Cuộc gọi video luôn bao gồm trả lời bằng giọng nói.

**H3.7 – Kết quả và tiến bộ.** Kết quả một buổi luôn kèm lộ trình học đề xuất. Đối chiếu kỹ năng với CV chỉ có ở buổi theo JD và CV. "Yêu cầu chấm lại" chỉ xuất hiện khi lần chấm bị lỗi.

**H3.8 – Quản trị nội dung.** Quy trình nội dung theo cách các nền tảng đào tạo thực tế vận hành:

- **Ngân hàng câu hỏi:** biên soạn (kết thúc bằng việc gửi duyệt) → duyệt và phát hành → ngừng sử dụng. AI hỗ trợ soạn nháp và rà soát, nhưng quyết định phát hành thuộc về người.
- **Cây kỹ năng:** hệ thống tự đề xuất kỹ năng mới, quản trị viên duyệt khi có đề xuất chờ.
- **Dữ liệu nền:** quản trị viên duy trì danh mục, khung buổi phỏng vấn và chính sách chấm độ phù hợp.

**H3.9 – Quản trị người dùng và thống kê.** Quản trị viên tra cứu người dùng. Từ đó, quản trị viên khoá hoặc mở khoá tài khoản vi phạm, hoặc cấp và thu hồi quyền quản trị. Ngoài ra, quản trị viên xem thống kê hoạt động: số người dùng, số buổi, tỉ lệ hoàn thành, chi phí gọi AI.

## Kiểm tra

| Mục | Kết quả |
|---|---|
| UC1 use case là mục tiêu, không CRUD, không bước con | Đạt. Gộp "Đổi mật khẩu" vào "Quản lý thông tin cá nhân"; "Gửi duyệt" là bước cuối của "Biên soạn câu hỏi" |
| UC2 tác nhân chính trái, hệ thống ngoài phải | Đạt, trừ ba chỗ đặt khác để không cắt đường (vẫn có nhãn `«system»`): Google ở H3.2 bên trái; Dịch vụ AI ở H3.6a, H3.6b phía dưới, nối thẳng vào use case gốc |
| UC3 chiều include/extend | Đạt: extend trỏ từ mở rộng về gốc, có điều kiện; include trỏ từ gốc tới use case được bao gồm |
| UC4 tác nhân là người hoặc hệ thống có vai trò nghiệp vụ | Đạt: bỏ tác nhân thời gian, bỏ hạ tầng (thư điện tử) và thành phần nội bộ (máy dựng hình) |
| UC5 số tác nhân | 4 trên hình tổng quát (trước: 11) |
| Đường nối | Cả 9 hình: mọi đường là một đoạn thẳng, không cắt nhau, không chồng nét, cách hình khác ≥ 6 px (công cụ tự kiểm, 23/12/2026) |
| Khổ giấy | Rộng 492 – 614 px (≈ 5,1 – 6,4 inch), vừa khổ A4 dọc |
| Đơn sắc, ≤ 1 phần tử nhấn mạnh mỗi hình | Đạt |

Điểm tự chấm: 95/100 (Nghiệp vụ 24/25 · Ký pháp 19/20 · Logic 19/20 · Nhất quán 14/15 · Khả năng đọc 14/15 · Tái tạo 5/5). Khả năng đọc và tái tạo tăng nhờ đường thẳng và bước tự kiểm tra hình học.

## Việc chủ dự án cần xác nhận

1. Người soạn và người duyệt câu hỏi cùng là "Quản trị viên". Nếu muốn tách vai trò "Chuyên gia nội dung" như các nền tảng lớn, phải thêm một tác nhân ở H3.2 và H3.8.
2. "Phân quyền quản trị viên" (H3.9) là thiết kế theo nghiệp vụ thực tế, mã nguồn chưa có (GAP-06).
3. Bước "gửi duyệt" câu hỏi chưa có trong mã nguồn (GAP-01).
