# `src/services/project-map/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** SƠ ĐỒ LUỒNG CHỨC NĂNG cho trang admin `/admin/project-map`: khai báo luồng từng chức năng (viết tay), dựng thành cây có mô tả file tự động, kiểm tra còn khớp code, phục vụ qua API.

## Cách hoạt động

1. Luồng được khai báo tay trong [`flows/`](flows/README.md), mỗi chức năng một file `flows/<nhóm>/<mã>.ts`: mỗi bước gồm tên, tầng (page, route, controller, service...), file, tên hàm, và phần giải thích cho người mới: `does` (làm gì, bắt buộc), `how` (làm như thế nào), `note` (lưu ý).
2. `npm run project-map:generate` gọi `project-map-builder.ts`: gán id cho từng ô, đọc dòng `// Tác dụng:` của file làm mô tả, báo lỗi nếu file / hàm / endpoint không còn. Không lỗi thì ghi `project-map.generated.json`.
3. `ProjectMapService` import tĩnh file JSON đó (tsc chép vào `dist/`), nên server production không cần đọc mã nguồn.
4. Test `tests/project-map/project-map-sync.contract.test.ts` fail khi sơ đồ lệch code hoặc JSON chưa sinh lại.

**Khi nào phải chạy lại `npm run project-map:generate`:** sau khi sửa file trong `flows/`, hoặc sửa dòng "Tác dụng" của một file có trên sơ đồ, hoặc đổi tên / xoá file, hàm, endpoint đang được tham chiếu. `npm run project-map:check` chỉ kiểm tra, không ghi.

## Thư mục con

| Thư mục | Tác dụng |
|---|---|
| [`flows/`](flows/README.md) | Khai báo luồng viết tay theo nhóm: người dùng, phỏng vấn, quản trị, hệ thống. |

## Các file

| File | Tác dụng |
|---|---|
| [`flow-types.ts`](flow-types.ts) | Kiểu dữ liệu của "Sơ đồ luồng chức năng" (trang admin /admin/project-map): khai báo luồng viết tay (FeatureFlowSpec/FlowStepSpec, có does / how / note cho người mới) và dạng đã dựng trả về client (ProjectMap/ProjectMapNode, schemaVersion 2); giới hạn độ dài `DOES_MAX_LENGTH`. |
| [`project-map-builder.ts`](project-map-builder.ts) | Dựng sơ đồ luồng chức năng từ khai báo viết tay: gán id cho từng ô, giữ mô tả does / how / note, đọc dòng `// Tác dụng:` của file làm mô tả, kiểm tra file / hàm / endpoint còn tồn tại và mỗi bước có `does` hợp lệ (trả danh sách lỗi). Hàm thuần, việc đọc file được truyền vào nên test được không cần ổ đĩa. |
| [`project-map-source.ts`](project-map-source.ts) | Dựng sơ đồ luồng từ mã nguồn trên ổ đĩa (đọc file thật trong thư mục backend/) và đường dẫn file JSON đã sinh. Chỉ dùng lúc phát triển (script generate + test đồng bộ), không dùng khi server chạy. |
| [`project-map.generated.json`](project-map.generated.json) | File SINH TỰ ĐỘNG bởi `npm run project-map:generate`, không sửa tay. |
| [`ProjectMapService.ts`](ProjectMapService.ts) | Trả sơ đồ luồng chức năng cho trang admin. Dữ liệu là file JSON đã sinh sẵn lúc phát triển (import tĩnh nên được tsc chép vào dist/, server production không cần đọc mã nguồn). |
