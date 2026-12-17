# `client/src/features/TailoredCv/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Phần soạn "CV theo JD" dùng ở nửa phải màn hình đối chiếu /fit/:id (`features/CvJdWorkspace/`): sửa CV, chèn gợi ý, tải / lưu bản nháp, xuất DOCX / in PDF.

## Các file

| File | Tác dụng |
|---|---|
| [`CvEditor.tsx`](CvEditor.tsx) | Trình soạn CV theo JD: sửa từng mục; câu gợi ý vừa áp dụng nằm trong khung nét đứt, sửa tại chỗ, Giữ / Bỏ (MATCH-2 bước 2); câu AI viết lại một câu có sẵn thì hiện câu gốc, Bỏ trả câu gốc (bước 4). |
| [`CvPreview.tsx`](CvPreview.tsx) | Bố cục in A4 của CV – thứ được in khi "Tải PDF" (`window.print()`). |
| [`draftOps.ts`](draftOps.ts) | Các thao tác sửa bản nháp CV theo JD (tìm chỗ [...] chưa điền, tên file, dòng liên hệ). Chèn / thay câu gợi ý nằm ở `pendingSuggestions.ts`. |
| [`pendingSuggestions.ts`](pendingSuggestions.ts) | Hàm thuần cho câu đề xuất trong CV: đưa câu gợi ý vào CV (`applySuggestion`: thay đúng chỗ câu gốc nếu AI viết lại, không thì thêm cuối), tách / ghép với gạch đầu dòng thường (giữ vị trí câu đề xuất), sửa / xoá một câu, đếm. |
| [`pendingSuggestions.test.ts`](pendingSuggestions.test.ts) | Kiểm thử câu đề xuất trong CV. |
| [`exportDocx.ts`](exportDocx.ts) | Xuất CV ra DOCX (thư viện `docx`, nạp động), bố cục 1 cột thân thiện ATS. |
| [`taskStatus.ts`](taskStatus.ts) | Hàm thuần cho biết mỗi câu gợi ý đã được server tính điểm / còn chỗ [...] chưa điền / đang lưu / chưa làm (MATCH-1 bước 3). Không tự cộng điểm; `features/CvJdWorkspace/requirementRows.ts` dùng để chọn bước của từng dòng. |
| [`taskStatus.test.ts`](taskStatus.test.ts) | Kiểm thử trạng thái việc. |
| [`useTailoredCv.ts`](useTailoredCv.ts) | Hook của màn hình đối chiếu: tải song song bản nháp + báo cáo Fit + JD, tự lưu sau 1,5 giây, tính lại điểm ước tính; chèn gợi ý thành câu đề xuất chờ Giữ / Bỏ (danh sách lưu cùng bản nháp trên server; chưa Giữ thì chưa tính điểm, MATCH-6), xác nhận có / chưa có kỹ năng, nhờ AI viết lại từng dòng hoặc "Gợi ý sửa tất cả" một lần gọi (`suggestAll`). |
| [`draftOps.test.ts`](draftOps.test.ts) | Kiểm thử các thao tác sửa bản nháp CV theo JD. |
