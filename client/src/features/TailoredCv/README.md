# `client/src/features/TailoredCv/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Soạn "CV theo JD": sửa CV, chèn gợi ý, xem điểm ước tính, xuất DOCX / in PDF.

## Các file

| File | Tác dụng |
|---|---|
| [`CvEditor.tsx`](CvEditor.tsx) | Trình soạn CV theo JD: sửa từng mục, chèn gợi ý. |
| [`CvPreview.tsx`](CvPreview.tsx) | Bố cục in A4 của CV – thứ được in khi "Tải PDF" (`window.print()`). |
| [`draftOps.ts`](draftOps.ts) | Các thao tác sửa bản nháp CV theo JD (thêm/sửa/xoá gạch đầu dòng, chèn gợi ý). |
| [`exportDocx.ts`](exportDocx.ts) | Xuất CV ra DOCX (thư viện `docx`, nạp động), bố cục 1 cột thân thiện ATS. |
| [`SuggestionList.tsx`](SuggestionList.tsx) | Danh sách gợi ý sửa CV để người dùng chấp nhận / bỏ qua. |
| [`useTailoredCv.ts`](useTailoredCv.ts) | Hook tải / lưu bản nháp CV theo JD và tính lại điểm ước tính. |
| [`draftOps.test.ts`](draftOps.test.ts) | Kiểm thử các thao tác sửa bản nháp CV theo JD. |
