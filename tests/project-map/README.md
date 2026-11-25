# `tests/project-map/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test sơ đồ luồng chức năng (trang admin `/admin/project-map`): hàm dựng sơ đồ và việc sơ đồ còn khớp mã nguồn.

## Các file

| File | Tác dụng |
|---|---|
| [`project-map-builder.unit.test.ts`](project-map-builder.unit.test.ts) | Kiểm thử hàm dựng sơ đồ luồng chức năng: đọc dòng "Tác dụng", nhận diện khai báo hàm / endpoint, gán id, gom mô tả file, giữ mô tả does / how / note và báo lỗi khi file / hàm / endpoint không còn tồn tại hoặc bước thiếu / quá dài mô tả does. |
| [`project-map-sync.contract.test.ts`](project-map-sync.contract.test.ts) | Kiểm tra sơ đồ luồng chức năng còn khớp với code: mọi file / hàm / endpoint được khai báo trong services/project-map/flows/ còn tồn tại và file project-map.generated.json đã được sinh lại. Fail → sửa khai báo luồng rồi chạy `npm run project-map:generate`. |
