# `src/services/taxonomy/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** CÂY KỸ NĂNG: chuẩn hoá tên kỹ năng (bí danh, gõ sai), quản lý kỹ năng.

## Các file

| File | Tác dụng |
|---|---|
| [`SkillNodeService.ts`](SkillNodeService.ts) | Service nghiệp vụ skill-node (getAllSkillNodes, getSkillNodeById, updateSkillNode, approveSkillNode). |
| [`SkillNormalizer.ts`](SkillNormalizer.ts) | Chuẩn hoá kỹ năng: alias map, n-gram (alias mơ hồ cần từ ngữ cảnh, F-02), Levenshtein ≤ 2 với alias ≥ 7 ký tự; `match`, `findAllExact`, `computeStrength`; cache. |
| [`ambiguous-aliases.ts`](ambiguous-aliases.ts) | Danh sách alias kỹ năng "mơ hồ" (trùng từ tiếng Anh thường hoặc từ tiếng Việt bỏ dấu) và quy tắc ngữ cảnh: alias mơ hồ nằm giữa một câu chỉ được tính là kỹ năng khi có từ ngữ cảnh gần đó (F-02). |
