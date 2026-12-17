# `client/src/features/TailoredCv/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Phần soạn "CV theo JD" dùng ở nửa phải màn hình đối chiếu /fit/:id (`features/CvJdWorkspace/`): sửa CV, chèn gợi ý, tải / lưu bản nháp, xuất DOCX / in PDF.

## Các file

| File | Tác dụng |
|---|---|
| [`CvEditor.tsx`](CvEditor.tsx) | Trình soạn CV theo JD: sửa từng mục, chèn gợi ý. |
| [`CvPreview.tsx`](CvPreview.tsx) | Bố cục in A4 của CV – thứ được in khi "Tải PDF" (`window.print()`). |
| [`draftOps.ts`](draftOps.ts) | Các thao tác sửa bản nháp CV theo JD (thêm/sửa/xoá gạch đầu dòng, chèn gợi ý). |
| [`exportDocx.ts`](exportDocx.ts) | Xuất CV ra DOCX (thư viện `docx`, nạp động), bố cục 1 cột thân thiện ATS. |
| [`taskStatus.ts`](taskStatus.ts) | Hàm thuần cho biết mỗi câu gợi ý đã được server tính điểm / còn chỗ [...] chưa điền / đang lưu / chưa làm (MATCH-1 bước 3). Không tự cộng điểm; `features/CvJdWorkspace/requirementRows.ts` dùng để chọn bước của từng dòng. |
| [`taskStatus.test.ts`](taskStatus.test.ts) | Kiểm thử trạng thái việc. |
| [`useTailoredCv.ts`](useTailoredCv.ts) | Hook của màn hình đối chiếu: tải song song bản nháp + báo cáo Fit + JD, tự lưu sau 1,5 giây, tính lại điểm ước tính; chèn gợi ý, xác nhận có / chưa có kỹ năng, nhờ AI viết lại. |
| [`draftOps.test.ts`](draftOps.test.ts) | Kiểm thử các thao tác sửa bản nháp CV theo JD. |
