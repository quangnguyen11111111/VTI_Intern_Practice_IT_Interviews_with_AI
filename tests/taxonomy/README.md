# `tests/taxonomy/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Test cây kỹ năng và danh mục.

## Các file

| File | Tác dụng |
|---|---|
| [`admin-skill-node.integration.test.ts`](admin-skill-node.integration.test.ts) | Kiểm thử API admin cây kỹ năng. |
| [`skill-normalizer.unit.test.ts`](skill-normalizer.unit.test.ts) | Kiểm thử chuẩn hoá tên kỹ năng (bí danh, gõ sai). |
| [`skill-normalizer-false-match.unit.test.ts`](skill-normalizer-false-match.unit.test.ts) | Kiểm thử F-02 trên taxonomy seed thật: từ tiếng Anh thường / tiếng Việt bỏ dấu không bị nhận nhầm thành kỹ năng, tên kỹ năng thật vẫn khớp. |
| [`taxonomy-and-setup-contracts.integration.test.ts`](taxonomy-and-setup-contracts.integration.test.ts) | Kiểm thử API danh mục, tạo phiên phỏng vấn và cổng chặn Fit qua HTTP. |
| [`taxonomy-proposal-job.unit.test.ts`](taxonomy-proposal-job.unit.test.ts) | Kiểm thử job đề xuất kỹ năng mới vào cây kỹ năng. |
