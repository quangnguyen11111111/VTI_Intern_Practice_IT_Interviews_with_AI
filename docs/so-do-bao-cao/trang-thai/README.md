# `so-do-bao-cao/trang-thai/` – Biểu đồ trạng thái (mục 3.4 báo cáo)

**Thư mục này để làm gì:** 8 biểu đồ trạng thái UML cho các đối tượng nghiệp vụ có vòng đời, kèm bảng mô tả trạng thái và bảng chuyển trạng thái để chép vào báo cáo. Góc nhìn: **nghiệp vụ**. Mã trạng thái (Consolas) khớp với enum trong code ở những đối tượng có cột trạng thái. Lập ngày 22/12/2026, đối chiếu code cùng ngày.

| File | Mã | Đối tượng | Cột trạng thái trong code |
|---|---|---|---|
| [H3-10-trang-thai-buoi-phong-van.puml](H3-10-trang-thai-buoi-phong-van.puml) | H3.10 | Buổi phỏng vấn | `interviewsessions.status` (+ `failedStage`) |
| [H3-11-trang-thai-cau-hoi-trong-buoi.puml](H3-11-trang-thai-cau-hoi-trong-buoi.puml) | H3.11 | Câu hỏi trong một buổi | Không có; suy ra từ `askedAt`, `answeredAt`, cờ bỏ qua, kết quả chấm |
| [H3-12-trang-thai-tai-lieu-jd-cv.puml](H3-12-trang-thai-tai-lieu-jd-cv.puml) | H3.12 | Tài liệu JD / CV | `status` (chỉ dùng `ACTIVE`) |
| [H3-13-trang-thai-de-xuat-sua-cv.puml](H3-13-trang-thai-de-xuat-sua-cv.puml) | H3.13 | Đề xuất sửa CV theo JD | Không có; đề xuất chờ duyệt nằm trong `tailoredCv.pending` |
| [H3-14-trang-thai-cau-hoi-ngan-hang.puml](H3-14-trang-thai-cau-hoi-ngan-hang.puml) | H3.14 | Câu hỏi trong ngân hàng | `questionbankitems.status` |
| [H3-15-trang-thai-ky-nang.puml](H3-15-trang-thai-ky-nang.puml) | H3.15 | Kỹ năng trong cây kỹ năng | `skillnodes.status` |
| [H3-16a-trang-thai-chinh-sach-cham-do-phu-hop.puml](H3-16a-trang-thai-chinh-sach-cham-do-phu-hop.puml) | H3.16a | Chính sách chấm độ phù hợp | `fitpolicies.status` |
| [H3-16b-trang-thai-khung-de-phong-van.puml](H3-16b-trang-thai-khung-de-phong-van.puml) | H3.16b | Khung đề phỏng vấn | `interviewblueprints.status` |
| `out/*.png`, `out/*.svg` | | Ảnh xuất | |

Quy ước trong hình: tên trạng thái in đậm, dòng dưới là mã lưu CSDL; dòng chữ thường trong ô là hoạt động bên trong (`entry /`, `do /`) hoặc chuyển nội bộ (sự kiện không đổi trạng thái). Nhãn mũi tên theo dạng `sự kiện [điều kiện] / hành động`. Ô viền đậm là trạng thái chính của đối tượng.

---

## H3.10 – Buổi phỏng vấn

**Thuyết minh gợi ý.** Buổi phỏng vấn đi theo trục chính từ trên xuống: chờ chuẩn bị → đang soạn câu hỏi → đang phỏng vấn → đang chấm điểm → hoàn thành. Câu hỏi được lấy từ ngân hàng câu hỏi (cùng câu dựng từ CV); AI chỉ được gọi khi ngân hàng không đủ câu, nên "soạn câu hỏi" không đồng nghĩa với "gọi AI". Ở cả hai bước chạy nền (soạn câu, chấm điểm), lỗi tạm thời được thử lại tối đa 3 lần mà buổi vẫn giữ nguyên trạng thái (chuyển nội bộ); lỗi không thử lại được thì thất bại ngay ở lần đầu. Lỗi được tách theo giai đoạn vì xử lý khác nhau: lỗi khi soạn câu hỏi kết thúc buổi và hoàn lại hạn mức ngày, còn lỗi khi chấm điểm giữ lại câu trả lời và điểm tạm để ứng viên yêu cầu chấm lại. Có hai đường vào trạng thái đang chấm từ đang phỏng vấn: trả lời xong lượt cuối, hoặc kết thúc sớm khi đã trả lời ít nhất hai câu chính. Buổi chưa bắt đầu hoặc đang dở có thể bị bỏ, do ứng viên chủ động hoặc do quá 24 giờ không hoạt động. Hai trạng thái đang soạn và đang chấm không bỏ ngang được vì tiến trình nền đang xử lý.

| Trạng thái | Mã | Ý nghĩa |
|---|---|---|
| Chờ chuẩn bị | `PENDING` | Buổi vừa tạo với thông tin thiết lập, chưa soạn câu hỏi, chưa trừ hạn mức |
| Đang soạn câu hỏi | `GENERATING` | Tiến trình nền chọn câu từ ngân hàng (và câu dựng từ CV); chỉ gọi AI khi ngân hàng thiếu câu. Lỗi tạm thời được thử lại, tối đa 3 lần |
| Đang phỏng vấn | `IN_PROGRESS` | Ứng viên đang hỏi–đáp theo lượt |
| Đang chấm điểm | `EVALUATING` | Tiến trình nền chấm toàn buổi bằng AI. Lỗi tạm thời được thử lại, tối đa 3 lần |
| Hoàn thành | `COMPLETED` | Có điểm, nhận xét, lộ trình học; tính vào thống kê (trừ buổi kết thúc sớm) |
| Lỗi soạn câu hỏi | `FAILED` (`failedStage = GENERATION`) | Soạn câu thất bại (lỗi không thử lại được, hoặc đã thử 3 lần); hạn mức ngày đã được hoàn |
| Lỗi chấm điểm | `FAILED` (`failedStage = EVALUATION`) | Chấm thất bại (lỗi không thử lại được, hoặc đã thử 3 lần); có điểm tạm (không chính thức), chấm lại được; không hoàn hạn mức |
| Bỏ dở | `ABANDONED` | Buổi bị bỏ, không có điểm, không mở lại được |

| Trạng thái hiện tại | Sự kiện / hành động | Người thực hiện | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| (bắt đầu) | Tạo buổi | Ứng viên | | Chờ chuẩn bị |
| Chờ chuẩn bị | Yêu cầu soạn câu hỏi / trừ một lượt hạn mức ngày | Ứng viên | Còn hạn mức | Đang soạn câu hỏi |
| Chờ chuẩn bị | Bỏ buổi, hoặc 24 giờ không hoạt động | Ứng viên / Hệ thống (hết hạn 24 giờ) | | Bỏ dở |
| Đang soạn câu hỏi | Lỗi tạm thời / thử lại sau (chuyển nội bộ) | Hệ thống | Chưa đủ 3 lần thử | Đang soạn câu hỏi |
| Đang soạn câu hỏi | Soạn xong | Hệ thống | | Đang phỏng vấn |
| Đang soạn câu hỏi | Soạn câu thất bại / hoàn hạn mức | Hệ thống | Lỗi không thử lại được, hoặc đã thử 3 lần | Lỗi soạn câu hỏi |
| Đang phỏng vấn | Trả lời lượt cuối | Ứng viên | | Đang chấm điểm |
| Đang phỏng vấn | Kết thúc sớm / chấm phần đã trả lời | Ứng viên | Đã trả lời ≥ 2 câu chính | Đang chấm điểm |
| Đang phỏng vấn | Bỏ buổi, hoặc 24 giờ không hoạt động | Ứng viên / Hệ thống (hết hạn 24 giờ) | | Bỏ dở |
| Đang chấm điểm | Chấm xong / lưu điểm, lộ trình học | Hệ thống | | Hoàn thành |
| Đang chấm điểm | Lỗi tạm thời / thử lại sau (chuyển nội bộ) | Hệ thống | Chưa đủ 3 lần thử | Đang chấm điểm |
| Đang chấm điểm | Chấm thất bại / lưu điểm tạm | Hệ thống | Lỗi không thử lại được, hoặc đã thử 3 lần | Lỗi chấm điểm |
| Lỗi chấm điểm | Yêu cầu chấm lại / dùng lại bản trả lời cũ | Ứng viên | Chưa quá 3 lần trong ngày | Đang chấm điểm |

## H3.11 – Câu hỏi trong một buổi phỏng vấn

**Thuyết minh gợi ý.** Mỗi câu hỏi (kể cả câu đào sâu, là một câu hỏi mới gắn với câu cha) bắt đầu ở trạng thái đang hỏi. Khi ứng viên hỏi lại hoặc trả lời lạc đề, người phỏng vấn làm rõ hoặc nhắc lại câu hỏi nhưng câu hỏi không đổi trạng thái, vì vậy hai việc này được vẽ là chuyển nội bộ trong ô "Đang hỏi". Câu trả lời được đánh giá độ phủ ý chính ngay khi nhận (không gọi AI) để quyết định lượt tiếp theo. Câu đã trả lời và câu bỏ qua cùng chờ đến khi cả buổi được chấm một lần ở cuối buổi; câu kết và các câu của buổi bị bỏ dở không được chấm.

| Trạng thái | Ý nghĩa |
|---|---|
| Đang hỏi | Câu hỏi đã được đặt, chờ ứng viên trả lời |
| Chờ chấm (hợp thành) | Câu hỏi đã có phản hồi, chờ chấm cuối buổi |
| ↳ Đã trả lời | Có câu trả lời; đã đánh giá độ phủ ý chính |
| ↳ Đã bỏ qua | Ứng viên bỏ qua; khi chấm tính 0 điểm |
| Đã chấm | Có điểm và nhận xét của AI |
| Không chấm | Câu kết, câu đang hỏi dở khi kết thúc sớm, hoặc câu của buổi bị bỏ dở |

| Trạng thái hiện tại | Sự kiện / hành động | Người thực hiện | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| (bắt đầu) | Đặt câu hỏi | Hệ thống (người phỏng vấn ảo) | | Đang hỏi |
| Đang hỏi | Hỏi lại / trả lời làm rõ | Ứng viên → Hệ thống | ≤ 2 lần mỗi câu, ≤ 6 lần mỗi buổi | Đang hỏi |
| Đang hỏi | Trả lời lạc đề / nhắc lại câu hỏi | Ứng viên → Hệ thống | Lần đầu ở câu này, ≤ 3 lần mỗi buổi | Đang hỏi |
| Đang hỏi | Trả lời | Ứng viên | | Đã trả lời |
| Đang hỏi | Bỏ qua | Ứng viên | | Đã bỏ qua |
| Đang hỏi | Buổi kết thúc sớm hoặc bị bỏ dở | Ứng viên / Hệ thống (hết hạn 24 giờ) | | Không chấm |
| Chờ chấm | Buổi chấm xong | Hệ thống | Không phải câu kết | Đã chấm |
| Chờ chấm | Buổi bị bỏ dở, hoặc chấm xong | Hệ thống | Là câu kết (với trường hợp chấm xong) | Không chấm |

## H3.12 – Tài liệu JD / CV

**Thuyết minh gợi ý.** Một tài liệu JD hoặc CV chỉ được lưu khi qua được toàn bộ bước xử lý: kiểm tra chữ ký tệp, kiểm tra chất lượng văn bản trước khi gọi AI, bóc tách bằng AI và kiểm tra sau bóc tách. Tài liệu không đạt (không có lớp chữ, sai loại tài liệu, không đọc được) hoặc gặp lỗi AI thì không được lưu và hạn mức được hoàn lại. Tài liệu đang sử dụng có thể được ứng viên hiệu chỉnh; khi xoá tài liệu hoặc xoá tài khoản, các đánh giá độ phù hợp dùng tài liệu đó bị xoá theo.

| Trạng thái | Mã | Ý nghĩa |
|---|---|---|
| Đang xử lý | (không lưu) | Đang kiểm tra và bóc tách trong một yêu cầu tải lên |
| Không xử lý được | (không lưu) | Bị từ chối với mã lý do (ví dụ `CV_NO_TEXT_LAYER`, `JD_LOOKS_LIKE_CV`) hoặc AI lỗi |
| Đang sử dụng | `ACTIVE` | Hồ sơ đã bóc tách, dùng cho đối chiếu và phỏng vấn |
| Đã xoá | (bản ghi bị xoá) | Không còn trong hệ thống |

| Trạng thái hiện tại | Sự kiện / hành động | Người thực hiện | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| (bắt đầu) | Tải tài liệu lên | Ứng viên | Còn hạn mức ngày; với CV: đã đồng ý xử lý CV | Đang xử lý |
| Đang xử lý | Không đạt kiểm tra hoặc AI lỗi / hoàn hạn mức | Hệ thống | | Không xử lý được |
| Đang xử lý | Bóc tách thành công | Hệ thống | | Đang sử dụng |
| Đang sử dụng | Hiệu chỉnh kết quả bóc tách | Ứng viên | | Đang sử dụng |
| Đang sử dụng | Xoá tài liệu hoặc xoá tài khoản / xoá đánh giá liên quan | Ứng viên | | Đã xoá |

## H3.13 – Đề xuất sửa CV theo JD

**Thuyết minh gợi ý.** Mỗi câu AI đề xuất cho CV theo JD đi qua bộ kiểm tra chống bịa đặt; câu thêm thông tin không có trong CV gốc bị thay bằng câu mẫu an toàn thay vì bị loại, nên mọi đề xuất đều đến trạng thái chờ duyệt. Ứng viên quyết định giữ hoặc bỏ từng câu; bỏ một câu viết lại thì câu gốc được trả về chỗ cũ. Chỉ câu đã giữ mới được tính vào điểm ước tính và được dùng để hỏi trong buổi phỏng vấn theo CV đã sửa.

| Trạng thái | Ý nghĩa |
|---|---|
| Chờ duyệt | Câu đề xuất hiện trong CV, đánh dấu chờ quyết định; không tính điểm |
| Đã giữ | Câu trở thành nội dung CV; tính vào điểm ước tính |
| Đã bỏ | Câu bị loại khỏi CV; câu gốc (nếu bị thay) được trả lại |

| Trạng thái hiện tại | Sự kiện / hành động | Người thực hiện | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| (bắt đầu) | AI đề xuất câu | Hệ thống | Đạt kiểm tra chống bịa đặt | Chờ duyệt |
| (bắt đầu) | AI đề xuất câu / thay bằng câu mẫu | Hệ thống | Không đạt kiểm tra | Chờ duyệt |
| Chờ duyệt | Sửa nội dung câu | Ứng viên | | Chờ duyệt |
| Chờ duyệt | Bấm Giữ / tính lại điểm ước tính | Ứng viên | | Đã giữ |
| Chờ duyệt | Bấm Bỏ / trả lại câu gốc | Ứng viên | | Đã bỏ |

## H3.14 – Câu hỏi trong ngân hàng

**Thuyết minh gợi ý.** Câu hỏi được soạn tay hoặc do AI soạn nháp, luôn bắt đầu ở bản nháp và có thể nhờ AI rà soát. Theo nghiệp vụ, câu hỏi phải qua bước chờ duyệt trước khi phát hành, và chỉ phát hành được khi tổng trọng số các ý chính bằng 1. Câu đã phát hành không sửa trực tiếp để giữ nguyên căn cứ chấm của các buổi cũ; muốn đổi nội dung thì ngừng sử dụng và tạo câu mới. Chỉ câu đã phát hành mới được chọn vào buổi phỏng vấn.

| Trạng thái | Mã | Ý nghĩa |
|---|---|---|
| Bản nháp | `DRAFT` | Đang soạn, sửa được, chưa dùng cho buổi phỏng vấn |
| Chờ duyệt | `IN_REVIEW` | Chờ người duyệt quyết định |
| Đã phát hành | `PUBLISHED` | Được chọn vào buổi phỏng vấn; không sửa được |
| Ngừng sử dụng | `RETIRED` | Không còn được chọn; giữ lại để truy vết buổi cũ |

| Trạng thái hiện tại | Sự kiện / hành động | Người thực hiện | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| (bắt đầu) | Soạn tay hoặc AI soạn nháp | Quản trị viên | | Bản nháp |
| Bản nháp | Sửa nội dung / AI rà soát | Quản trị viên | | Bản nháp |
| Bản nháp | Gửi duyệt *(chưa cài đặt)* | Quản trị viên | | Chờ duyệt |
| Bản nháp | Huỷ bản nháp | Quản trị viên | | Ngừng sử dụng |
| Chờ duyệt | Yêu cầu sửa | Quản trị viên | | Bản nháp |
| Chờ duyệt | Phát hành | Quản trị viên | Tổng trọng số ý chính = 1 | Đã phát hành |
| Chờ duyệt | Từ chối | Quản trị viên | | Ngừng sử dụng |
| Đã phát hành | Ngừng sử dụng | Quản trị viên | | Ngừng sử dụng |

Chênh lệch với bản cài đặt (GAP-01): code cho phát hành thẳng từ `DRAFT`; chưa có thao tác chuyển sang `IN_REVIEW`. Hình vẽ theo nghiệp vụ, không đánh dấu riêng; việc bổ sung luồng thuộc phần mã nguồn.

## H3.15 – Kỹ năng trong cây kỹ năng

**Thuyết minh gợi ý.** Kỹ năng có hai nguồn: nạp sẵn từ danh mục chuẩn (đang dùng ngay) hoặc do hệ thống tự đề xuất (tác vụ định kỳ) từ các thuật ngữ trong JD/CV chưa khớp với kỹ năng nào (chờ duyệt). Một thuật ngữ gặp lại chỉ tăng số lần đề xuất của kỹ năng đang chờ duyệt, không tạo bản trùng. Quản trị viên duyệt hoặc từ chối đề xuất; kỹ năng ngừng dùng có thể được dùng lại. Biểu đồ không có trạng thái kết thúc vì bản ghi kỹ năng không bị xoá: câu hỏi và hồ sơ cũ vẫn tham chiếu tới nó.

| Trạng thái | Mã | Ý nghĩa |
|---|---|---|
| Chờ duyệt | `PENDING_REVIEW` | Đề xuất tự động, chưa dùng để chuẩn hoá kỹ năng |
| Đang dùng | `ACTIVE` | Dùng để nhận diện kỹ năng trong JD/CV và chọn câu hỏi |
| Ngừng dùng | `INACTIVE` | Không dùng để nhận diện, giữ để truy vết |

| Trạng thái hiện tại | Sự kiện / hành động | Người thực hiện | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| (bắt đầu) | Nạp từ danh mục chuẩn | Hệ thống | | Đang dùng |
| (bắt đầu) | Đề xuất kỹ năng mới | Hệ thống | Thuật ngữ chưa khớp kỹ năng nào | Chờ duyệt |
| Chờ duyệt | Thuật ngữ gặp lại / tăng số lần đề xuất | Hệ thống | | Chờ duyệt |
| Chờ duyệt | Duyệt | Quản trị viên | | Đang dùng |
| Chờ duyệt | Từ chối | Quản trị viên | | Ngừng dùng |
| Đang dùng | Sửa tên, bí danh, quan hệ | Quản trị viên | | Đang dùng |
| Đang dùng | Ngừng dùng | Quản trị viên | | Ngừng dùng |
| Ngừng dùng | Dùng lại | Quản trị viên | | Đang dùng |

## H3.16a – Chính sách chấm độ phù hợp

**Thuyết minh gợi ý.** Chính sách chấm độ phù hợp là bộ trọng số dùng chung cho mọi lần đối chiếu CV với JD. Quy tắc trung tâm: toàn hệ thống luôn có **đúng một** phiên bản đang áp dụng, vì không có chính sách thì không chấm được độ phù hợp. Do đó không có thao tác lưu trữ tay: phiên bản đang áp dụng chỉ rời trạng thái này khi một phiên bản khác được phát hành thay. Muốn đổi trọng số, quản trị viên tạo bản nháp mới (sao chép phiên bản đang áp dụng, số phiên bản tăng một), sửa rồi phát hành. Mỗi kết quả đối chiếu ghi số phiên bản chính sách đã dùng, nên phiên bản cũ được giữ ở trạng thái lưu trữ để giải thích các điểm đã chấm; bản nháp bị huỷ thì xoá hẳn vì chưa từng được dùng.

| Trạng thái | Mã | Ý nghĩa |
|---|---|---|
| Bản nháp | `DRAFT` | Đang soạn, chưa ảnh hưởng tới kết quả chấm; chỉ trạng thái này được sửa |
| Đang áp dụng | `PUBLISHED` | Phiên bản duy nhất hệ thống dùng khi chấm độ phù hợp |
| Lưu trữ | `ARCHIVED` | Đã từng áp dụng; chỉ đọc, giữ để giải thích kết quả đã chấm theo số phiên bản |

| Trạng thái hiện tại | Sự kiện / hành động | Người thực hiện | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| (bắt đầu) | Tạo phiên bản / sao chép phiên bản đang áp dụng, số phiên bản + 1 | Quản trị viên | | Bản nháp |
| Bản nháp | Sửa trọng số (chuyển nội bộ) | Quản trị viên | Dữ liệu hợp lệ (ví dụ ba trọng số nhóm cộng bằng 1) | Bản nháp |
| Bản nháp | Phát hành / lưu trữ phiên bản đang áp dụng | Quản trị viên | | Đang áp dụng |
| Bản nháp | Huỷ bản nháp / xoá | Quản trị viên | | (kết thúc) |
| Đang áp dụng | Phiên bản khác được phát hành | Quản trị viên (gián tiếp) | | Lưu trữ |

Chênh lệch với code hiện tại: GAP-09 (chưa có huỷ bản nháp; phát hành không kiểm trạng thái nguồn nên bản lưu trữ phát hành lại được; hai lệnh ghi khi phát hành chưa nằm trong một giao dịch; bản nháp mới sao chép phiên bản có số lớn nhất, có thể là một bản nháp khác chứ không phải bản đang áp dụng).

## H3.16b – Khung đề phỏng vấn

**Thuyết minh gợi ý.** Khung đề quy định các giai đoạn của buổi phỏng vấn cho **một cặp vị trí + cấp độ**. Khác chính sách chấm, mỗi cặp có tối đa một khung đang áp dụng, và có thể không có khung nào: khi đó hệ thống dùng cấu trúc buổi mặc định. Vì vậy quản trị viên được lưu trữ tay khung đang áp dụng. Phát hành một khung thì khung đang áp dụng **cùng vị trí và cấp độ** tự chuyển sang lưu trữ; khung của cặp khác không bị ảnh hưởng. Khung đang áp dụng không sửa trực tiếp; muốn đổi thì tạo bản nháp mới rồi phát hành thay.

| Trạng thái | Mã | Ý nghĩa |
|---|---|---|
| Bản nháp | `DRAFT` | Đang soạn, chưa dùng khi lập buổi; chỉ trạng thái này được sửa |
| Đang áp dụng | `PUBLISHED` | Khung được dùng khi lập buổi phỏng vấn cho cặp vị trí + cấp độ của nó; tối đa một khung mỗi cặp |
| Lưu trữ | `ARCHIVED` | Ngừng dùng, chỉ đọc |

| Trạng thái hiện tại | Sự kiện / hành động | Người thực hiện | Điều kiện | Trạng thái mới |
|---|---|---|---|---|
| (bắt đầu) | Tạo khung đề cho một vị trí + cấp độ | Quản trị viên | | Bản nháp |
| Bản nháp | Sửa các giai đoạn (chuyển nội bộ) | Quản trị viên | | Bản nháp |
| Bản nháp | Phát hành / lưu trữ khung đang áp dụng cùng vị trí và cấp độ | Quản trị viên | | Đang áp dụng |
| Bản nháp | Huỷ bản nháp | Quản trị viên | | Lưu trữ |
| Đang áp dụng | Lưu trữ tay (cặp vị trí + cấp độ quay về cấu trúc mặc định), hoặc khung khác cùng vị trí và cấp độ được phát hành | Quản trị viên | | Lưu trữ |

Chênh lệch với code hiện tại: GAP-08 (`InterviewBlueprintService` không kiểm trạng thái nào: tạo / sửa nhận thẳng trường `status`, sửa được khung đang áp dụng, phát hành không lưu trữ khung cũ cùng cặp nên có thể có nhiều khung cùng áp dụng — bộ chọn câu lấy khung sửa gần nhất —, khung đã lưu trữ phát hành lại được).

---

## Kiểm tra

| Mục (quality-rubric §2) | Kết quả |
|---|---|
| T1 mọi trạng thái đến được từ trạng thái đầu | Đạt cả 8 hình |
| T2 trạng thái không kết thúc có đường ra; kết thúc nối final | Đạt. H3.15 cố ý không có final (đã giải thích); "Lỗi chấm điểm" ở H3.10 không có final vì luôn chấm lại được |
| T3 mọi chuyển có nhãn; cùng sự kiện cùng nguồn thì guard loại trừ | Đạt (H3.13: hai guard `[đạt]` / `[không đạt]`; H3.11: `[không phải câu kết]` / `[là câu kết]`) |
| T4 khớp 1-1 với bảng chuyển và enum | Đạt; khác biệt ghi rõ: H3.11, H3.13 không có cột trạng thái; H3.12 không dùng `ARCHIVED`; H3.14 `IN_REVIEW` chưa có luồng; H3.16a, H3.16b ghi chênh lệch GAP-09, GAP-08 |
| T5 có chuyển huỷ / hết hạn / lỗi | Đạt (bỏ dở, `after(24 giờ)`, lỗi xử lý nền, huỷ bản nháp, từ chối) |
| Không dùng hành động làm tên trạng thái | Đạt |
| Đường cắt nhau | Không còn (H3.11 dùng trạng thái hợp thành "Chờ chấm" để bỏ chỗ giao bắt buộc) |
| Cỡ chữ khi in | Đạt: hình rộng nhất 1005 px ở 150 dpi |

Điểm tự chấm: 93/100 (Nghiệp vụ 24/25 · Ký pháp 19/20 · Logic 19/20 · Nhất quán 14/15 · Khả năng đọc 13/15 · Tái tạo 4/5: mã Consolas hiển thị hơi đậm do nét phông, không phải lỗi).

## Việc chủ dự án cần xác nhận

1. H3.14: theo nghiệp vụ, câu hỏi phải qua "Chờ duyệt"; code hiện phát hành thẳng từ bản nháp. Giữ hình theo nghiệp vụ và ghi hạn chế, hay bổ sung luồng vào code?
2. H3.16 đã tách thành H3.16a (chính sách chấm) và H3.16b (khung đề) ngày 23/12/2026 (lỗi S2). Hình vẽ theo nghiệp vụ; code khung đề chưa ép trạng thái nào (GAP-08), code chính sách thiếu huỷ bản nháp và giao dịch khi phát hành (GAP-09). Sửa code hay chỉ ghi hạn chế: chờ chủ dự án quyết định.
3. H3.12, H3.13: hai đối tượng không có cột trạng thái trong CSDL; trạng thái là khái niệm nghiệp vụ, đã ghi rõ trong bảng mô tả.
