# `client/src/features/CvJdWorkspace/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Màn hình đối chiếu CV ↔ JD một trang `/fit/:id` (MATCH-2, 17/12/2026), trang ghép ở `pages/CvJdWorkspacePage.tsx`. Thay hai trang cũ "Báo cáo độ phù hợp" (`features/FitReport/`, đã xoá) và "Soạn CV theo JD" `/fit/:id/cv`. Phần soạn CV bên phải dùng lại `features/TailoredCv/`.

## Các file

| File | Tác dụng |
|---|---|
| [`MatchHeader.tsx`](MatchHeader.tsx) | Thanh trên cùng: tên vị trí, một con số độ khớp (cập nhật sau mỗi lần tự lưu) trên thanh có vạch mục tiêu (ngưỡng STRONG của FitPolicy), phần tăng nhờ sửa CV, số câu đề xuất chưa Giữ (chưa tính điểm), số yêu cầu đã có, trạng thái lưu, nút DOCX / PDF / "Luyện phỏng vấn". |
| [`RequirementList.tsx`](RequirementList.tsx) | Cột trái: danh sách yêu cầu JD, mỗi dòng một màu và một bước tiếp theo; mở một dòng để trả lời có/chưa, áp dụng câu gợi ý, nhờ AI viết lại, hoàn tác, đổi ý. Bấm dòng thì CV bên phải cuộn tới chỗ liên quan. FITJ-3: dòng có phán quyết của AI hiện mức, câu trích "Bằng chứng trong CV" và lý do. |
| [`requirementRows.ts`](requirementRows.ts) | Hàm thuần dựng các dòng yêu cầu (màu, bước tiếp theo, điểm tăng, thứ tự, đếm x/y). Điểm chỉ lấy từ server (`appliedRequirementIds`). FITJ-3: kèm phán quyết của người phán (`judgment`) nếu có. |
| [`requirementRows.test.ts`](requirementRows.test.ts) | Kiểm thử hàm dựng dòng yêu cầu. |
| [`SuggestAllBar.tsx`](SuggestAllBar.tsx) | Thanh "✨ Gợi ý sửa tất cả" trên danh sách yêu cầu (MATCH-2 bước 4): một nút gọi AI một lần cho mọi dòng "Có gợi ý sửa", kèm lời giải thích (chỉ dùng thông tin có trong CV, tốn 1 lượt hạn mức) và thông báo kết quả. |
| [`SuggestAllBar.test.tsx`](SuggestAllBar.test.tsx) | Kiểm thử thanh "Gợi ý sửa tất cả". |
| [`WorkspaceExtras.tsx`](WorkspaceExtras.tsx) | Các mục phụ thu gọn ở cuối cột trái: trình bày CV, buổi phỏng vấn sẽ hỏi gì + chế độ gợi ý, công việc trong JD, so sánh với lần trước. |
| [`FitComparisonPanel.tsx`](FitComparisonPanel.tsx) | Khối so sánh điểm phù hợp giữa hai lần đánh giá (chuyển từ `features/FitReport/`). |
