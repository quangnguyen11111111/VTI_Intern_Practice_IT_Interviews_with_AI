# `src/services/taxonomy/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** CÂY KỸ NĂNG: chuẩn hoá tên kỹ năng (bí danh, gõ sai), quản lý kỹ năng.

## Các file

| File | Tác dụng |
|---|---|
| [`SkillNodeService.ts`](SkillNodeService.ts) | Service nghiệp vụ skill-node (getAllSkillNodes, getSkillNodeById, updateSkillNode, approveSkillNode). |
| [`SkillNormalizer.ts`](SkillNormalizer.ts) | Chuẩn hoá kỹ năng: alias map, n-gram, Levenshtein ≤ 2; `match`, `findAllExact`, `computeStrength`; cache. |
