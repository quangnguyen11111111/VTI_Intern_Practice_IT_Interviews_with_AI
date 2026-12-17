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
| [`JdPanel.tsx`](JdPanel.tsx) | Tab "Xem JD": yêu cầu JD theo mức cần thiết (CV gốc đã thể hiện tới đâu, đã sửa trong bản này) + danh sách công việc. Bản bóc tách, server không lưu nguyên văn JD. |
| [`TaskPanel.tsx`](TaskPanel.tsx) | Danh sách việc 3 tab + tab "Xem JD" (thẻ tự hiện trạng thái theo `taskStatus`, nút "Xem trong CV", mở đúng thẻ theo `?req=`): Cần xác nhận / Thêm vào CV (chèn, AI viết giúp, viết lại từ câu của mình, hoàn tác) / Nên học (đổi ý). Chỗ duy nhất có thao tác sửa CV theo JD (MATCH-1). |
| [`taskGroups.ts`](taskGroups.ts) | Hàm thuần chia gợi ý thành 3 tab, xếp việc chưa xong lên trước, đếm tiến độ, tab mở sẵn. |
| [`taskGroups.test.ts`](taskGroups.test.ts) | Kiểm thử hàm chia tab việc. |
| [`taskStatus.ts`](taskStatus.ts) | Hàm thuần cho biết mỗi việc "Thêm vào CV" đã tính điểm / đã có nhưng không cộng điểm / còn chỗ [...] chưa điền / đang lưu / chưa làm (MATCH-1 bước 3). Không tự cộng điểm. |
| [`taskStatus.test.ts`](taskStatus.test.ts) | Kiểm thử trạng thái việc. |
| [`useTailoredCv.ts`](useTailoredCv.ts) | Hook tải / lưu bản nháp CV theo JD, tính lại điểm ước tính; tải kèm báo cáo Fit + tên yêu cầu JD cho tab "Nên học" và nút hoàn tác. |
| [`draftOps.test.ts`](draftOps.test.ts) | Kiểm thử các thao tác sửa bản nháp CV theo JD. |
