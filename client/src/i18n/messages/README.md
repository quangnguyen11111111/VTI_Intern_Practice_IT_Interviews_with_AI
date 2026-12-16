# `client/src/i18n/messages/`

**Thư mục này để làm gì:** Từ điển chữ giao diện VI/EN (F-13), chia theo module tính năng. Mỗi module export `{ vi, en }`; `vi.ts` / `en.ts` gộp mọi module lại.

**Thêm chữ mới:** thêm key vào phần `vi` của module phù hợp (tiền tố key = tên module, vd `setup.*`, `cv.*`), rồi thêm cùng key vào phần `en`. Thiếu key ở `en` thì `tsc` báo lỗi (`satisfies DictionaryModule<typeof vi>`); tên tham số `{ten}` ở bản en khác bản vi thì test `i18n.test.tsx` báo lỗi.

**Thêm module mới:** tạo file `<ten>.ts` theo mẫu các file dưới, rồi gộp ở CẢ `vi.ts` và `en.ts`.

## Các file

| File | Tác dụng |
|---|---|
| [`module.ts`](module.ts) | Kiểu `DictionaryModule<V>`: một module gồm `vi` (bản gốc) và `en` buộc có đủ key của `vi`. |
| [`vi.ts`](vi.ts) | Từ điển tiếng Việt: gộp phần `vi` của mọi module; kiểu `MessageKey` (mọi key hợp lệ) lấy từ đây. |
| [`en.ts`](en.ts) | Từ điển tiếng Anh: gộp phần `en` của mọi module; kiểu `Record<MessageKey, string>` buộc đủ key. |
| [`common.ts`](common.ts) | Chữ dùng chung (lưu, huỷ, đang tải, lỗi chung), thanh điều hướng, vài câu của phòng phỏng vấn. |
| [`auth.ts`](auth.ts) | Đăng nhập / đăng ký / quên & đặt lại / đổi mật khẩu, đăng nhập Google, và lỗi kiểm tra form (`validation.*`, dùng làm message của schema zod). |
| [`intake.ts`](intake.ts) | Tải JD/CV (dropzone), cảnh báo chất lượng bóc tách, bảng rà soát kết quả trích xuất, gợi ý phỏng vấn từ JD/CV. |
| [`fit.ts`](fit.ts) | Báo cáo độ phù hợp CV ↔ JD: band, chế độ luyện tập, nhóm yêu cầu, kết luận, gợi ý sửa CV, so sánh hai lần chấm; trang "Đối chiếu CV & JD" `/fit` (key `match.*`). |
| [`setup.ts`](setup.ts) | Trang `/setup` "Trải nghiệm phỏng vấn": stepper 3 bước, form thủ công, chọn chế độ và bắt đầu. |
| [`cv.ts`](cv.ts) | "CV theo JD" (trình soạn, gợi ý, bản in, tiêu đề mục file DOCX). |
| [`history.ts`](history.ts) | Trang lịch sử `/history` và nhãn trạng thái phiên `status.*` dùng chung. |
| [`result.ts`](result.ts) | Trang kết quả phỏng vấn, trang thống kê `/analytics`, tên 5 tiêu chí chấm điểm `dimension.*`. |
| [`profile.ts`](profile.ts) | Trang hồ sơ `/profile`: thông tin cá nhân, đồng ý xử lý CV, xoá tài khoản. |
| [`home.ts`](home.ts) | Trang chủ `/` và chân trang (footer). |
| [`room.ts`](room.ts) | Phòng phỏng vấn: màn hình chờ AI, phòng bài thi 5 câu kiểu cũ, lỗi khi mở phiên, vài chữ còn sót của phòng hội thoại. |
| [`admin.ts`](admin.ts) | Khu quản trị `/admin`: người dùng, system prompt, số liệu, role/level/technology, taxonomy kỹ năng, chính sách Fit (kể cả nhãn 11 luật lint CV `admin.cvRule.*`), ngân hàng câu hỏi, blueprint. |
| [`projectMap.ts`](projectMap.ts) | Khung giao diện trang Sơ đồ luồng chức năng `/admin/project-map`: thanh công cụ, popup chi tiết, tìm kiếm, tên nhóm, nhãn và lời giải thích từng tầng. Nội dung luồng do backend sinh nên không dịch. |
| [`privacy.ts`](privacy.ts) | Trang Chính sách quyền riêng tư `/privacy` (PRIVACY-1): dữ liệu thu thập, mục đích, bên thứ ba (Gemini, Cloud TTS…), thời gian lưu, quyền của người dùng, bảo mật; câu dẫn tới chính sách ở trang đăng ký. Nội dung phải khớp code và `docs/data-retention.md`. |
