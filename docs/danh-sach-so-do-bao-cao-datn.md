# Danh sách sơ đồ cần vẽ cho báo cáo đồ án tốt nghiệp

> Lập ngày 22/12/2026, dùng hai skill `graduation-thesis-engineering` và `technical-diagram-engineering`. Bố cục chương bám theo bản mẫu `BaoCao_DATN_LuuNgocMai_0136367_v2.docx` (chương 1–4; chương 3 gồm use case → đặc tả → trạng thái → hoạt động → tuần tự → lớp → CSDL → API).
> Danh sách này **không** dựa trên các danh sách sơ đồ đã có trước trong dự án. Nó được lập lại từ nghiệp vụ thực tế của bài toán "luyện phỏng vấn IT bằng AI". Code (model, route, service) chỉ dùng để kiểm chứng tên thực thể và trạng thái.

## 0. Nguyên tắc chọn

1. **Nghiệp vụ trước, code sau.** Sơ đồ chương 3 phần phân tích vẽ theo góc nhìn nghiệp vụ (Business View). Sơ đồ phần thiết kế (tuần tự, lớp, CSDL, triển khai) vẽ theo thiết kế (Design View). Chỗ code chưa theo kịp nghiệp vụ được ghi vào **bảng chênh lệch (mục 7)**, không sửa nghiệp vụ cho khớp code.
2. **Một sơ đồ trả lời một câu hỏi.** Cột "Trả lời câu hỏi" ở mỗi bảng là lý do sơ đồ tồn tại. Không trả lời được câu hỏi nào mới thì không vẽ.
3. **Chỉ vẽ activity/tuần tự cho luồng đạt ít nhất một tiêu chí:** (a) nhiều tác nhân, (b) nhiều nhánh/ngoại lệ, (c) gọi hệ thống ngoài hoặc xử lý bất đồng bộ, (d) là đóng góp chính của đề tài. Tiêu chí này nên ghi vào báo cáo để giải thích vì sao không vẽ cho mọi use case.
4. **Cái gì một bảng nói đủ thì dùng bảng** (danh sách tác nhân, phân quyền, API, quy tắc quyết định).
5. Ô trạng thái ghi cả tên nghiệp vụ và mã lưu CSDL (`Đang phỏng vấn / IN_PROGRESS`). Mỗi biểu đồ trạng thái đi kèm **bảng mô tả trạng thái + bảng chuyển trạng thái**.

## 1. Tác nhân và thuật ngữ thống nhất (dùng chung cho mọi sơ đồ)

| Tác nhân | Loại | Vai trò nghiệp vụ |
|---|---|---|
Gom lại ngày 23/12/2026: **4 tác nhân** (trước là 11). Sơ đồ vẽ theo nghiệp vụ thực tế; mã nguồn chỉ để tham khảo và phải đi theo thiết kế.

| Tác nhân | Loại | Vai trò nghiệp vụ |
|---|---|---|
| Ứng viên | Chính | Người luyện phỏng vấn: đăng ký và quản lý tài khoản, quản lý CV/JD, đối chiếu và tối ưu CV theo JD, luyện phỏng vấn, xem kết quả và tiến bộ. Người chưa có tài khoản đóng vai Ứng viên khi đăng ký |
| Quản trị viên | Chính | Quản lý nội dung phỏng vấn (danh mục, cây kỹ năng, ngân hàng câu hỏi, khung buổi phỏng vấn, chính sách chấm), quản lý người dùng và phân quyền, xem thống kê |
| Dịch vụ AI | Phụ (hệ thống ngoài) | Mọi năng lực AI bên ngoài: bóc tách JD/CV, cá nhân hoá và hỏi đào sâu, trả lời hỏi lại, chấm điểm, gợi ý sửa CV, soạn và rà soát câu hỏi, nhận dạng và tổng hợp giọng nói |
| Dịch vụ đăng nhập Google | Phụ (hệ thống ngoài) | Nhà cung cấp định danh cho đăng nhập bằng Google |

Tác nhân trừu tượng **"Người dùng"** (Ứng viên, Quản trị viên kế thừa) chỉ dùng trong H3.3 để gom use case tài khoản chung.

Không còn là tác nhân:

- **Khách:** gộp vào Ứng viên.
- **Dịch vụ nhận dạng / tổng hợp giọng nói:** gộp vào Dịch vụ AI.
- **Máy dựng hình người phỏng vấn ảo:** thành phần nội bộ, xuất hiện ở kiến trúc và triển khai.
- **Dịch vụ thư điện tử:** hạ tầng, ghi trong đặc tả và sơ đồ ngữ cảnh.
- **Bộ hẹn giờ:** ba tác vụ định kỳ là quy tắc nghiệp vụ và yêu cầu phi chức năng, xem [use-case/README.md](so-do-bao-cao/use-case/README.md).

Thuật ngữ cố định: *JD* (mô tả công việc), *CV* (hồ sơ năng lực), *Đánh giá độ phù hợp* (Fit), *CV theo JD*, *Buổi phỏng vấn*, *Lượt* (một lần hỏi–đáp), *Câu hỏi chính / câu hỏi đào sâu / câu kết*, *Ý chính* (key point), *Ngân hàng câu hỏi*, *Khung đề* (blueprint), *Cây kỹ năng*, *Chế độ luyện* (Bám mục tiêu / Vừa sức / Lấp lỗ hổng), *Hạn mức ngày*.

## 2. Những phần của dự án KHÔNG đưa vào sơ đồ (và lý do)

| Phần trong mã nguồn | Lý do loại |
|---|---|
| Vai trò `INTERVIEWER` | Không có chức năng riêng, quyền giống Ứng viên. Trong nghiệp vụ luyện phỏng vấn tự học, người phỏng vấn là AI. Ghi vào mục hướng phát triển (người phỏng vấn thật, chấm chéo) nếu cần |
| Buổi phỏng vấn kiểu "bài thi 5 câu" (`strategy: STANDARD`, `POST /:id/submit`, `InterviewRoom` cũ) | Luồng cũ, giao diện không còn tạo. Nghiệp vụ chỉ có phỏng vấn hội thoại theo lượt |
| Trang sơ đồ luồng chức năng `/admin/project-map` | Công cụ cho lập trình viên, không phục vụ nghiệp vụ |
| Bật/tắt máy GPU trên trang admin (`/admin/avatar-server`) | Vận hành hạ tầng và kiểm soát chi phí đồ án. Chỉ nhắc trong sơ đồ triển khai (nút máy GPU), không thành use case |
| Cầu dao AI (`AiSettings`), bảng giới hạn tần suất (`api-rate-limit`), bảng giới hạn khôi phục mật khẩu | Cơ chế kỹ thuật. Trình bày trong yêu cầu phi chức năng bằng bảng, không vẽ |
| `ProviderUsageAttempt`, script đo token, hiệu chuẩn Fit, `metrics:scoring-eval` | Công cụ đo đạc của người làm đồ án. Kết quả đưa vào chương 4 dạng bảng/biểu đồ số liệu, không vẽ thành sơ đồ thiết kế |
| Cache bóc tách theo hash, cache kết quả chấm (`EvaluationCache`) | Chi tiết tối ưu. Chỉ xuất hiện như một bước trong sơ đồ tuần tự, không có sơ đồ riêng |
| Quản lý system prompt | Đã gỡ khỏi hệ thống |
| Trạng thái `INACTIVE` của tài khoản | Không có luồng nghiệp vụ nào đưa tài khoản vào trạng thái này |
| Các bước công nghệ thuần tuý (cắt file WAV, sao chép tài nguyên VAD, nạp worker phân tích PDF) | Mức triển khai, không thuộc tài liệu thiết kế |

## 3. Chương 1 – Đặt vấn đề và định hướng giải pháp (2 sơ đồ)

| Mã | Chú thích hình (đề xuất) | Loại / ký pháp | Góc nhìn | Trả lời câu hỏi | Nội dung chính |
|---|---|---|---|---|---|
| H1.1 | Quy trình chuẩn bị phỏng vấn truyền thống của ứng viên IT | BPMN 2.0 (1 pool, lane Ứng viên / Người hỗ trợ) | Nghiệp vụ (hiện trạng) | Ứng viên hiện chuẩn bị thế nào, vướng ở đâu? | Đọc JD thủ công → tự sửa CV → tìm câu hỏi trên mạng → luyện một mình hoặc nhờ người quen → không có phản hồi đo được. Đánh dấu điểm nghẽn (không biết CV khớp JD đến đâu, không ai hỏi đào sâu, không có thang điểm) |
| H1.2 | Quy trình luyện phỏng vấn đề xuất với hệ thống | BPMN 2.0 (pool Ứng viên, pool Hệ thống; luồng thông điệp tới Dịch vụ AI) | Nghiệp vụ (đề xuất) | Hệ thống thay đổi quy trình đó ra sao? | Tải JD + CV → nhận đánh giá độ phù hợp → sửa CV theo JD → phỏng vấn hội thoại (chữ / giọng / gọi video) → nhận điểm và lộ trình → luyện lại chủ đề yếu (vòng lặp). Đây là "bản đồ" cho toàn bộ chương 3 |

## 4. Chương 2 – Cơ sở lý thuyết và công nghệ (4 sơ đồ minh hoạ khái niệm)

Chỉ vẽ khái niệm mà hội đồng cần hiểu để đọc chương 3; không vẽ lại kiến thức phổ thông (client–server, REST).

| Mã | Chú thích hình | Loại | Trả lời câu hỏi |
|---|---|---|---|
| H2.1 | Kiến trúc phân lớp có tiêm phụ thuộc của máy chủ | UML Package diagram | Các lớp route → middleware → controller → service → repository → model phụ thuộc theo một chiều thế nào; vì sao service chỉ biết giao diện repository |
| H2.2 | Mẫu Transactional Outbox cho xử lý bất đồng bộ | Sơ đồ khái niệm (component + ghi chú giao dịch) | Làm sao ghi trạng thái và phát việc cần làm trong cùng một giao dịch để không mất việc khi máy chủ dừng giữa chừng (cơ sở cho ADR 003) |
| H2.3 | Chuỗi xử lý hội thoại bằng giọng nói: phát hiện tiếng nói → chuyển giọng thành chữ → mô hình ngôn ngữ → tổng hợp giọng nói | Sơ đồ khối (pipeline) | Một lượt nói đi qua những khâu nào; độ trễ cộng dồn ở đâu; vai trò của VAD trong việc thay phiên nói |
| H2.4 | Thiết lập kết nối WebRTC giữa trình duyệt và máy dựng hình | UML Sequence (mức khái niệm: offer/answer SDP qua máy chủ trung gian, luồng media trực tiếp) | Vì sao video người phỏng vấn ảo đi thẳng từ máy GPU tới trình duyệt còn tín hiệu đi qua backend |

## 5. Chương 3 – Phân tích và thiết kế hệ thống

### 5.1. Bối cảnh hệ thống (1 sơ đồ, mục 3.1)

| Mã | Chú thích hình | Loại | Góc nhìn | Nội dung |
|---|---|---|---|---|
| H3.1 | Biểu đồ ngữ cảnh của hệ thống luyện phỏng vấn | C4 mức 1 (System Context) | Thiết kế | Hệ thống ở giữa; Ứng viên, Quản trị viên; hệ thống ngoài: Dịch vụ AI, Dịch vụ đăng nhập Google, Dịch vụ thư điện tử (sơ đồ ngữ cảnh ghi cả hạ tầng trao đổi dữ liệu). Mỗi mũi tên ghi dữ liệu trao đổi (ví dụ "văn bản CV đã che thông tin cá nhân") |

Đi kèm (bảng, không vẽ): Bảng tác nhân · Bảng yêu cầu chức năng · Bảng phân quyền theo tác nhân · Bảng yêu cầu phi chức năng (bảo mật, riêng tư theo Nghị định 13/2023, hạn mức, độ trễ hội thoại, khả năng chịu lỗi AI).

### 5.2. Biểu đồ use case (9 sơ đồ, mục 3.2) – VẼ 22/12/2026, LÀM LẠI 23/12/2026 (gom tác nhân), xem [so-do-bao-cao/use-case/](so-do-bao-cao/use-case/README.md)

| Mã | Chú thích hình | Use case chính (tên dạng động từ + mục tiêu) |
|---|---|---|
| H3.2 | Biểu đồ use case tổng quát | 7 nhóm: Quản lý tài khoản · Quản lý CV và JD · Đối chiếu và tối ưu CV theo JD · Luyện phỏng vấn · Xem kết quả và theo dõi tiến bộ · Quản trị nội dung phỏng vấn · Quản trị người dùng và thống kê. 4 tác nhân: Ứng viên, Quản trị viên, Dịch vụ AI, Dịch vụ đăng nhập Google |
| H3.3 | Phân rã: Quản lý tài khoản | Tác nhân trừu tượng "Người dùng": Đăng nhập (`<<extend>>` Đăng nhập bằng Google) · Khôi phục mật khẩu · Quản lý thông tin cá nhân · Đăng xuất. Riêng Ứng viên: Đăng ký · Đồng ý cho xử lý dữ liệu CV · Xoá tài khoản và toàn bộ dữ liệu |
| H3.4 | Phân rã: Quản lý CV và JD | Tải JD lên · Tải CV lên (`<<extend>>` Đồng ý cho xử lý dữ liệu CV) · Xem kết quả bóc tách (`<<extend>>` Hiệu chỉnh) · Xoá JD/CV. Tác nhân phụ: Dịch vụ AI |
| H3.5 | Phân rã: Đối chiếu và tối ưu CV theo JD | Đánh giá độ phù hợp · Xác nhận kỹ năng chưa rõ bằng chứng · So sánh với lần đánh giá trước · Soạn CV theo JD · Nhận gợi ý sửa từng mục / sửa tất cả (`<<extend>>`) · Giữ hoặc bỏ đề xuất · Xem điểm ước tính · Xuất CV ra DOCX/PDF |
| H3.6a + H3.6b | Phân rã: Luyện phỏng vấn (tách 2 hình: thiết lập buổi / tham gia buổi) | Thiết lập buổi phỏng vấn (theo JD + CV, theo vị trí/cấp độ, luyện lại chủ đề yếu) · Chọn chế độ luyện · Trả lời câu hỏi theo lượt (nối Dịch vụ AI) · `<<extend>>`: Hỏi lại người phỏng vấn, Đặt câu hỏi cuối buổi, Trả lời bằng giọng nói, Phỏng vấn qua cuộc gọi video · Kết thúc sớm buổi phỏng vấn |
| H3.7 | Phân rã: Xem kết quả và theo dõi tiến bộ | Xem kết quả buổi phỏng vấn (`<<include>>` lộ trình học) · Xem đối chiếu kỹ năng với CV · Yêu cầu chấm lại khi chấm lỗi · Xem lịch sử · Xem thống kê tiến bộ |
| H3.8 | Phân rã: Quản trị nội dung phỏng vấn | Quản lý danh mục vị trí / cấp độ / công nghệ · Quản lý cây kỹ năng (`<<extend>>` Duyệt kỹ năng được đề xuất) · Biên soạn câu hỏi (kết thúc bằng gửi duyệt; `<<extend>>` Soạn nháp bằng AI) · Duyệt và phát hành câu hỏi (`<<extend>>` Rà soát bằng AI) · Ngừng sử dụng câu hỏi · Quản lý khung buổi phỏng vấn · Cấu hình chính sách chấm độ phù hợp |
| H3.9 | Phân rã: Quản trị người dùng và thống kê | Tra cứu người dùng (`<<extend>>` Khoá / mở khoá tài khoản, Phân quyền quản trị viên) · Xem thống kê hoạt động hệ thống |

### 5.3. Đặc tả use case (bảng, mục 3.3) – chọn 12 use case

Đăng nhập (mật khẩu + Google) · Khôi phục mật khẩu · Tải CV lên · Xem đánh giá độ phù hợp · Soạn CV theo JD · Thiết lập buổi phỏng vấn · Trả lời câu hỏi theo lượt · Hỏi lại người phỏng vấn · Phỏng vấn qua cuộc gọi video · Kết thúc sớm buổi phỏng vấn · Xem kết quả và yêu cầu chấm lại · Duyệt và phát hành câu hỏi · Xoá tài khoản.

### 5.4. Trạng thái các đối tượng nghiệp vụ (7 sơ đồ + 14 bảng, mục 3.4) – ĐÃ VẼ 22/12/2026, xem [so-do-bao-cao/trang-thai/](so-do-bao-cao/trang-thai/README.md)

| Mã | Đối tượng | Trạng thái (tên / mã) | Ghi chú nghiệp vụ |
|---|---|---|---|
| H3.10 | Buổi phỏng vấn | Chờ chuẩn bị `PENDING` → Đang soạn câu hỏi `GENERATING` → Đang phỏng vấn `IN_PROGRESS` → Đang chấm `EVALUATING` → Hoàn thành `COMPLETED`; Lỗi `FAILED` (ghi giai đoạn lỗi: soạn câu / chấm); Bỏ dở `ABANDONED` | Lỗi khi chấm → Ứng viên yêu cầu chấm lại → quay về Đang chấm. Bỏ dở do người dùng hoặc do hệ thống tự đóng khi quá 24 giờ không hoạt động. Kết thúc sớm vẫn được chấm nhưng không tính vào thống kê. Đối tượng quan trọng nhất, nên dùng trạng thái lồng cho `IN_PROGRESS` nếu muốn thể hiện các giai đoạn OPENING → CV_DEEP_DIVE → JD_TECHNICAL → SCENARIO → CLOSING |
| H3.11 | Câu hỏi trong một buổi (lượt) | Đang hỏi (hỏi lại / nhắc lạc đề là chuyển nội bộ) → Chờ chấm {Đã trả lời, Đã bỏ qua} → Đã chấm; Không chấm | Giới hạn: hỏi lại 2 lần/câu, nhắc lạc đề 1 lần/câu, đào sâu tối đa 3 câu/buổi; câu kết không chấm. Đây là đóng góp chính của đề tài nên cần trạng thái riêng |
| H3.12 | Tài liệu JD / CV | Đang xử lý → Không xử lý được (không có lớp chữ, sai loại tài liệu, AI lỗi…) / Đang sử dụng (có thể hiệu chỉnh) → Đã xoá | Mã từ chối liệt kê trong bảng mô tả trạng thái. Xoá JD/CV kéo theo xoá đánh giá độ phù hợp liên quan |
| H3.13 | Đề xuất sửa CV theo JD | Chờ duyệt → Đã giữ / Đã bỏ; Đã giữ → Đã chỉnh tay | Quy tắc: điểm ước tính và câu hỏi phỏng vấn chỉ dùng phần đã giữ |
| H3.14 | Câu hỏi trong ngân hàng | Bản nháp `DRAFT` → Chờ duyệt `IN_REVIEW` → Đã phát hành `PUBLISHED` → Ngừng dùng `RETIRED` | Chỉ câu Đã phát hành được chọn vào buổi phỏng vấn; phát hành yêu cầu tổng trọng số ý chính = 1; câu đã phát hành không sửa, muốn đổi thì ngừng dùng và tạo bản mới (xem GAP-01) |
| H3.15 | Kỹ năng trong cây kỹ năng | Chờ duyệt `PENDING_REVIEW` → Đang dùng `ACTIVE` → Ngừng dùng `INACTIVE` | Kỹ năng mới do hệ thống tự đề xuất từ thuật ngữ chưa khớp, Quản trị viên duyệt |
| H3.16a | Chính sách chấm độ phù hợp | Bản nháp `DRAFT` → Đang áp dụng `PUBLISHED` → Lưu trữ `ARCHIVED`; bản nháp huỷ thì xoá | Toàn hệ thống luôn có đúng một phiên bản đang áp dụng, nên không lưu trữ tay; chỉ sửa bản nháp; bản lưu trữ giữ để giải thích kết quả đã chấm (xem GAP-09). Tách khỏi khung đề ngày 23/12/2026 (lỗi S2) vì hai vòng đời khác nhau |
| H3.16b | Khung đề phỏng vấn | Bản nháp `DRAFT` → Đang áp dụng `PUBLISHED` → Lưu trữ `ARCHIVED` | Mỗi cặp vị trí + cấp độ tối đa một khung đang áp dụng; phát hành thì lưu trữ khung cũ cùng cặp; lưu trữ tay được (cặp đó quay về cấu trúc mặc định); chỉ sửa bản nháp (xem GAP-08) |

Tài khoản (Hoạt động ↔ Bị khoá → Đã xoá) và lượt hạn mức (Giữ chỗ → Đã dùng / Đã hoàn trả) chỉ có 2–3 trạng thái tuyến tính: trình bày bằng **bảng chuyển trạng thái**, không vẽ.

### 5.5. Biểu đồ hoạt động có làn (10 sơ đồ, mục 3.5)

| Mã | Chú thích hình | Làn | Tiêu chí | Điểm phải thể hiện |
|---|---|---|---|---|
| H3.17 | Hoạt động đăng nhập (mật khẩu và Google) | Khách · Hệ thống · Dịch vụ xác thực Google | a, b, c | Tài khoản bị khoá, sai mật khẩu, tài khoản Google chưa có thì tạo mới / đã có thì liên kết |
| H3.18 | Hoạt động khôi phục mật khẩu qua OTP | Khách · Hệ thống · Dịch vụ thư điện tử | b, c | Không tiết lộ email có tồn tại hay không; OTP hết hạn / sai quá số lần; đặt lại xong thì thu hồi mọi phiên đăng nhập |
| H3.19 | Hoạt động tải và bóc tách CV | Ứng viên · Hệ thống · Dịch vụ AI | b, c | Kiểm tra đồng ý xử lý CV → hạn mức ngày → chữ ký tệp → chất lượng văn bản (chặn trước khi gọi AI) → che thông tin cá nhân → AI bóc tách → chuẩn hoá kỹ năng → kiểm tra sau bóc tách; lỗi thì hoàn hạn mức. JD dùng cùng luồng (ghi chú khác biệt) |
| H3.20 | Hoạt động đánh giá độ phù hợp CV–JD | Ứng viên · Hệ thống | b, d | So khớp từng yêu cầu (đạt / một phần / bằng chứng yếu / thiếu / không kiểm được) → phân loại lỗ hổng → kiểm tra chất lượng CV → tính điểm và mức → gợi ý chế độ luyện; Ứng viên xác nhận kỹ năng chưa rõ thì tính lại |
| H3.21 | Hoạt động soạn CV theo JD | Ứng viên · Hệ thống · Dịch vụ AI | a, b, d | Gợi ý một mục hoặc tất cả → kiểm tra chống bịa đặt → đề xuất chờ duyệt → Giữ / Bỏ / sửa tay → tính lại điểm ước tính (không gọi AI) → xuất tệp |
| H3.22 | Hoạt động thiết lập và bắt đầu buổi phỏng vấn | Ứng viên · Hệ thống · Dịch vụ AI | b, c, d | Hai đường vào (theo JD + CV / chọn vị trí–cấp độ); kiểm tra hạn mức; lập kế hoạch 5 giai đoạn; chọn câu từ ngân hàng theo kỹ năng JD, cá nhân hoá bằng AI, AI lỗi thì dùng câu mẫu; lỗi soạn câu thì hoàn hạn mức |
| H3.23 | Hoạt động xử lý một lượt hỏi–đáp | Ứng viên · Người phỏng vấn ảo (hệ thống) · Dịch vụ AI | b, c, d | **Sơ đồ trung tâm của đề tài.** Nhận câu trả lời → là hỏi lại? (trả lời làm rõ, giữ câu) → lạc đề? (nhắc lại câu hỏi) → đánh giá độ phủ ý chính → quyết định: đào sâu / sang câu tiếp / câu kết / kết thúc; đổi độ khó theo kết quả. Bảng quyết định đi kèm (bảng, không vẽ thêm) |
| H3.24 | Hoạt động phỏng vấn qua cuộc gọi video | Ứng viên · Trình duyệt · Hệ thống · Máy dựng hình | a, c, d | Vào phòng → máy dựng hình sẵn sàng? (không → ảnh tĩnh + giọng trình duyệt, buổi vẫn tiếp tục) → người phỏng vấn đọc câu hỏi → mic tự nghe → ngừng nói 1,5 s → chép lời → đếm ngược tự gửi (Ứng viên có thể sửa/huỷ) → gật đầu; Ứng viên nói chen thì ngắt lời người phỏng vấn |
| H3.25 | Hoạt động kết thúc buổi và chấm điểm | Ứng viên · Hệ thống · Dịch vụ AI | a, b, c | Kết thúc bình thường / kết thúc sớm / bỏ dở do quá hạn; chấm một lần cuối buổi; kiểm chéo; lỗi → Lỗi khi chấm + kết quả tạm → Ứng viên yêu cầu chấm lại (giới hạn số lần/ngày); thành công → lộ trình học, đối chiếu kỹ năng với CV |
| H3.26 | Hoạt động biên soạn và phát hành câu hỏi | Quản trị viên · Hệ thống · Dịch vụ AI | a, b, c | Soạn tay hoặc AI soạn nháp → AI rà soát (đạt / cần sửa / loại) → Quản trị viên sửa → kiểm tra bất biến (ý chính, trọng số) → phát hành; ngừng dùng |

### 5.6. Biểu đồ tuần tự (8 sơ đồ, mục 3.6)

Lifeline theo đúng tầng: Trình duyệt → Route/Middleware → Controller → Service → Repository → MongoDB; dịch vụ ngoài là lifeline riêng. Tối đa ~7 lifeline mỗi hình; dài thì tách bằng khung `ref`.

| Mã | Chú thích hình | Lý do chọn | Điểm phải thể hiện |
|---|---|---|---|
| H3.27 | Tuần tự đăng nhập và làm mới phiên bằng refresh token | Bảo mật | Cấp access token + refresh token qua cookie HttpOnly; xoay vòng refresh token; phát hiện dùng lại token cũ → thu hồi cả họ token |
| H3.28 | Tuần tự tải CV và bóc tách bằng AI | Hệ thống ngoài, nhiều kiểm tra | Middleware hạn mức + upload → phân tích tệp trong tiến trình cô lập → bộ kiểm tra chất lượng → tra bộ nhớ đệm theo hash → AI → kiểm tra đầu ra theo lược đồ → chuẩn hoá kỹ năng → lưu; `alt` lỗi thì trả hạn mức |
| H3.29 | Tuần tự tạo đánh giá độ phù hợp | Đóng góp chính | Tra kết quả theo hash đầu vào + phiên bản bộ máy → nạp chính sách đang áp dụng → bộ so khớp → phân loại lỗ hổng → kiểm tra chất lượng CV → lưu |
| H3.30 | Tuần tự gợi ý sửa CV theo JD | AI + chống bịa đặt | Gọi AI một lần cho tất cả mục → bộ kiểm tra chống bịa đặt loại câu thêm sự kiện không có trong CV → lưu đề xuất chờ duyệt; Giữ → tính lại điểm không gọi AI |
| H3.31 | Tuần tự tạo buổi phỏng vấn và soạn câu hỏi bất đồng bộ | Bất đồng bộ | Khoá chống gửi trùng (Idempotency-Key) → giao dịch: tạo buổi + bản ghi thao tác + sự kiện outbox → trả 202 → tiến trình nền nhận việc có thời hạn thuê → chọn câu + AI cá nhân hoá → cập nhật trạng thái có kiểm tra phiên bản → đẩy tiến độ qua SSE |
| H3.32 | Tuần tự gửi một lượt trả lời | Đóng góp chính | Kiểm tra trước (hỏi lại / lạc đề / câu kết) → đánh giá độ phủ (không gọi AI) → bộ quyết định lượt → `opt` vùng xám: AI hỏi đào sâu (hết giờ 12 s thì dùng câu kho) → lưu trong giao dịch, chống gửi lặp |
| H3.33 | Tuần tự một lượt nói trong cuộc gọi video | Nhiều hệ thống ngoài, thời gian thực | Hệ thống tổng hợp giọng nói → máy dựng hình → WebRTC tới trình duyệt; VAD → gửi WAV → nhận dạng giọng nói → bản chữ → gửi lượt (tham chiếu H3.32 bằng `ref`) → yêu cầu gật đầu; `alt` máy dựng hình lỗi → chế độ dự phòng |
| H3.34 | Tuần tự chấm điểm cuối buổi và chấm lại | Bất đồng bộ + AI | Sự kiện outbox chấm → tra bộ đệm kết quả → AI chấm → kiểm tra đầu ra + kiểm chéo → tính điểm tổng theo công thức → lưu; `alt` lỗi → Lỗi khi chấm + kết quả tạm; Ứng viên chấm lại → phát sự kiện mới |

Không vẽ tuần tự cho CRUD quản trị (danh mục, người dùng): mô tả bằng bảng API là đủ.

### 5.7. Kiến trúc và biểu đồ lớp (6 sơ đồ, mục 3.7)

| Mã | Chú thích hình | Loại | Nội dung |
|---|---|---|---|
| H3.35 | Kiến trúc tổng thể của hệ thống | C4 mức 2 (Container) | Ứng dụng web React · API Express · Tiến trình nền (outbox, tác vụ định kỳ) · MongoDB (replica set) · máy dựng hình GPU · các dịch vụ Google. Ghi giao thức trên mũi tên (HTTPS/REST, SSE, WebRTC, gRPC/HTTPS tới Google) |
| H3.36 | Các module nghiệp vụ của máy chủ và quan hệ phụ thuộc | UML Package | Tài khoản · Tiếp nhận JD/CV · Đối chiếu · Chọn câu hỏi · Hội thoại · Buổi phỏng vấn · Giọng nói · Người phỏng vấn ảo · AI · Ngân hàng câu hỏi · Cây kỹ năng · Hạn mức · Kiểm toán. Mũi tên phụ thuộc một chiều, không vòng |
| H3.37 | Mô hình miền: hồ sơ JD/CV và đánh giá độ phù hợp | UML Class (domain model) | Người dùng, JD (yêu cầu: bắt buộc / nên có / cộng điểm), CV (kỹ năng có bằng chứng, kinh nghiệm, dự án), Kỹ năng (cây, cha–con, liên quan), Đánh giá độ phù hợp (kết quả từng yêu cầu, lỗ hổng, xác nhận), CV theo JD (đề xuất, bản đã xác nhận), Chính sách chấm. Có thao tác nghiệp vụ chính (`tinhDiem()`, `xacNhan()`, `giu()`/`bo()`), không chép cột |
| H3.38 | Mô hình miền: buổi phỏng vấn và đánh giá | UML Class (domain model) | Buổi phỏng vấn, Trạng thái hội thoại (giai đoạn, số câu đào sâu…), Câu hỏi trong buổi (chính / đào sâu / câu kết; tham chiếu câu ngân hàng), Câu trả lời, Lần làm rõ, Kết quả chấm (5 tiêu chí, ý chính đạt/thiếu), Lộ trình học; Câu hỏi ngân hàng, Ý chính có trọng số, Khung đề |
| H3.39 | Thiết kế lớp điều phối lượt hội thoại | UML Class (design) | ConversationService, TurnPlanner, AnswerAssessor, TurnDecider, AdaptivePlanner, các bộ xử lý hỏi lại / lạc đề / câu kết, QuestionSelectionService. Thể hiện phân tách trách nhiệm và chỗ gọi AI |
| H3.40 | Các giao diện trừu tượng hoá dịch vụ ngoài | UML Class (design, mẫu Adapter/Strategy) | `IAiProvider`, `ISpeechToTextProvider`, bộ dựng hình người phỏng vấn ảo, bộ tổng hợp giọng nói, mỗi giao diện với bản thật / bản giả lập / bản tắt; chọn tại cấu hình tiêm phụ thuộc. Trả lời câu hỏi "thay nhà cung cấp AI thì sửa ở đâu" |

### 5.8. Thiết kế cơ sở dữ liệu (9 sơ đồ, mục 3.8) – ĐÃ VẼ 22/12/2026, xem [so-do-bao-cao/erd/](so-do-bao-cao/erd/README.md)

MongoDB là CSDL tài liệu: vẽ ERD **mức logic** theo ký pháp crow's foot. Tài liệu nhúng vẽ thành ô viền đứt có nhãn `«nhúng»`, nối với tài liệu cha bằng đường nét đứt. Tham chiếu ObjectId vẽ bằng đường nét liền, nhưng không có ràng buộc khoá ngoại: tính toàn vẹn do tầng ứng dụng đảm bảo. Phải giải thích quy ước này dưới hình đầu tiên. H3.44 và H3.47 tách làm hai hình (a, b) để in A4 vẫn đọc được.

| Mã | Chú thích hình | Collection (tên thật do Mongoose sinh) |
|---|---|---|
| H3.41 | Sơ đồ quan hệ tổng quát giữa các nhóm dữ liệu | 24 collection, chỉ tên + quan hệ chính liên nhóm (đặt trang ngang) |
| H3.42 | Nhóm người dùng và bảo mật | users, refreshtokens, passwordresetotps, auditlogs |
| H3.43 | Nhóm danh mục và cây kỹ năng | roles, levels, technologies, skillnodes (tự tham chiếu cha–con, liên quan) |
| H3.44a | Nhóm hồ sơ JD và CV | jobrequirementprofiles (nhúng yêu cầu), candidateprofiles (nhúng kỹ năng, kinh nghiệm, dự án…) |
| H3.44b | Nhóm đối chiếu CV với JD | fitassessments (nhúng kết quả từng yêu cầu, gợi ý xử lý, CV theo JD; tự tham chiếu lần trước), fitpolicies |
| H3.45 | Nhóm ngân hàng câu hỏi | questionbankitems (nhúng ý chính, câu nối tiếp), interviewblueprints |
| H3.46 | Nhóm buổi phỏng vấn và kết quả | interviewsessions (nhúng trạng thái hội thoại, thiết lập), interviewquestions (tự tham chiếu câu cha, nhúng lần hỏi lại), interviewsubmissions, interviewevaluationresults |
| H3.47a | Nhóm xử lý tin cậy | operationrecords, outboxevents, userquotaledgers |
| H3.47b | Nhóm hạn mức ngày | interviewquotas, intakequotas (nhúng lượt giữ chỗ), sttquotas |

Đi kèm (bảng): danh sách collection theo nhóm, mô tả trường của ~12 collection chính.

### 5.9. Thiết kế API (bảng, mục 3.9)

Bảng các nhóm API (`/auth`, `/profile`, `/intake`, `/fit-assessments`, `/interviews`, `/admin/*`), không vẽ sơ đồ.

## 6. Chương 4 – Cài đặt và kiểm thử

| Mã | Chú thích hình | Loại | Góc nhìn | Nội dung |
|---|---|---|---|---|
| H4.1 | Sơ đồ triển khai hệ thống | UML Deployment | Triển khai | Nút: Máy người dùng (trình duyệt) · Máy chủ VPS (Node.js: API + tiến trình nền) · Cụm MongoDB replica set · Máy ảo GPU L4 (máy dựng hình Ditto, TensorRT) · Google Cloud (Gemini/Vertex AI, Cloud TTS) · Máy chủ SMTP. Ghi giao thức và cổng trên đường truyền |
| H4.2 | Luồng dữ liệu cá nhân trong hệ thống | DFD mức 1 | Thiết kế | CV đi từ Ứng viên → kiểm tra → che thông tin cá nhân → Dịch vụ AI (ngoài Việt Nam) → kho hồ sơ; thông tin liên hệ chỉ ở trình duyệt; âm thanh không lưu; dọn dữ liệu theo hạn lưu trữ. Trả lời câu hỏi hội đồng về Nghị định 13/2023 |
| H4.3 | Quy trình tích hợp và triển khai liên tục | Sơ đồ hoạt động đơn giản | Triển khai | Nhánh đặt tên chuẩn → commit (husky + commitlint) → CI (kiểm tra kiểu, test, coverage) → gộp `main` → triển khai VPS. Chỉ vẽ nếu báo cáo có mục quy trình phát triển |
| H4.4–H4.x | Ảnh giao diện (không phải sơ đồ) | Ảnh chụp | – | Theo luồng: đăng nhập → tải JD/CV → màn hình đối chiếu CV & JD → phòng phỏng vấn dạng chat → phòng gọi video → trang kết quả → lịch sử / thống kê → trang quản trị ngân hàng câu hỏi |
| H4.y | Biểu đồ số liệu đánh giá (nếu có số liệu đo thật) | Biểu đồ cột / hộp | – | Độ lệch điểm chấm lặp lại (bộ đánh giá chấm điểm), độ trễ các khâu cuộc gọi (vào phòng → có video, chép lời, gật đầu), kết quả test theo module. Chỉ dùng số đã đo, ghi nguồn tệp số liệu |

## 7. Bảng chênh lệch nghiệp vụ ↔ hiện trạng cài đặt (phải nêu trong báo cáo)

Từ 23/12/2026: sơ đồ vẽ đúng thiết kế, **không** đánh dấu `«planned»` trong hình. Bảng này là danh sách việc mã nguồn phải làm để theo kịp thiết kế.

| Mã | Sơ đồ | Nghiệp vụ (vẽ trong báo cáo) | Hiện trạng code | Cách thể hiện |
|---|---|---|---|---|
| GAP-01 | H3.8, H3.14, H3.26 | Câu hỏi qua bước Chờ duyệt `IN_REVIEW` trước khi phát hành; người soạn và người duyệt nên là hai người | Có mã `IN_REVIEW` nhưng không luồng nào chuyển sang; Quản trị viên phát hành thẳng từ bản nháp; chỉ một vai trò quản trị | Vẽ đủ theo thiết kế, không đánh dấu |
| GAP-02 | H3.13 | Đề xuất có trạng thái riêng | Lưu dạng danh sách chờ trong bản CV theo JD, không có trường trạng thái từng đề xuất | Chấp nhận được (cách lưu khác, nghiệp vụ giữ nguyên) |
| GAP-03 | Yêu cầu phi chức năng, H4.2 | Dữ liệu hết hạn lưu trữ bị xoá tự động | Tác vụ định kỳ chỉ đếm (chạy thử), cờ xoá thật mặc định tắt | Ghi trong yêu cầu phi chức năng về quyền riêng tư; không còn là use case |
| GAP-04 | H3.12 | JD/CV chỉ có Đang sử dụng → Đã xoá | Model còn mã `ARCHIVED` nhưng không service nào dùng (đã kiểm 22/12/2026) | Không vẽ trạng thái Lưu trữ; bảng mô tả trạng thái không liệt kê `ARCHIVED` |
| GAP-06 | H3.9 | Quản trị viên cấp hoặc thu hồi quyền quản trị của người dùng khác | Chỉ có khoá / mở khoá; quyền quản trị gán trực tiếp trong CSDL | Vẽ đủ theo thiết kế |
| GAP-07 | H3.41–H3.47b | `userId` của buổi phỏng vấn và hạn mức là ObjectId tham chiếu người dùng | Đang lưu String | Đang sửa trên nhánh `refactor/DATA-1-userid-kieu-objectid` |
| GAP-08 | H3.16b | Khung đề chỉ sửa được ở bản nháp; phát hành thì lưu trữ khung đang áp dụng cùng vị trí và cấp độ; khung đã lưu trữ không phát hành lại | `InterviewBlueprintService` không kiểm trạng thái: tạo / sửa nhận thẳng `status`, sửa được khung đang áp dụng, phát hành không lưu trữ khung cũ (có thể nhiều khung cùng áp dụng, bộ chọn lấy khung sửa gần nhất), bản lưu trữ phát hành lại được | Vẽ đủ theo thiết kế, không đánh dấu |
| GAP-09 | H3.16a | Huỷ được bản nháp chính sách; chỉ bản nháp được phát hành; phát hành là một thao tác nguyên tử; bản nháp mới sao chép phiên bản đang áp dụng | Chưa có thao tác huỷ bản nháp; phát hành chỉ bỏ qua bản đang áp dụng nên bản lưu trữ phát hành lại được; lưu trữ bản cũ và phát hành bản mới là hai lệnh ghi riêng, không trong giao dịch; bản nháp mới sao chép phiên bản có số lớn nhất | Vẽ đủ theo thiết kế, không đánh dấu |
| GAP-05 | Phạm vi | Ngân hàng câu hỏi cho mọi vị trí IT | Chỉ 3 vị trí Frontend / Backend / Tester-QA, các vị trí khác chỉ chọn thủ công | Ghi phạm vi ở chương 1 |

## 8. Tổng hợp số lượng

| Chương | Số sơ đồ |
|---|---|
| Chương 1 | 2 |
| Chương 2 | 4 |
| Chương 3 | 50 (1 ngữ cảnh, 9 use case, 7 trạng thái, 10 hoạt động, 8 tuần tự, 6 kiến trúc/lớp, 9 ERD) |
| Chương 4 | 2–3 sơ đồ, cộng ảnh giao diện và biểu đồ số liệu |
| **Tổng** | **≈ 58 sơ đồ** |

Thứ tự vẽ khuyến nghị (sơ đồ sau dựa vào sơ đồ trước): H3.1 → use case H3.2–H3.9 → trạng thái H3.10–H3.16b → ERD H3.41–H3.47b → domain model H3.37–H3.38 → hoạt động → tuần tự → kiến trúc H3.35–H3.36, H3.39–H3.40 → chương 4 → chương 1–2.
