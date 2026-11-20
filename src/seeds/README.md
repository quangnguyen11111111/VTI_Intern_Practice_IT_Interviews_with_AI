# `src/seeds/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Dữ liệu khởi tạo DB (`npm run db:seed` – XOÁ SẠCH rồi seed lại, không chạy trên production).

**Quy ước đặt tên:** Mỗi collection một file `ten.seed.ts`, gọi từ `index.ts`.

## Các file

| File | Tác dụng |
|---|---|
| [`fit-policy.seed.ts`](fit-policy.seed.ts) | Seed dữ liệu fit-policy. |
| [`index.ts`](index.ts) | `npm run db:seed`: xoá sạch và seed lại các collection. |
| [`interview-blueprint.seed.ts`](interview-blueprint.seed.ts) | Blueprint mặc định cho mỗi cặp role/level, có slot DISCOVERY. |
| [`level.seed.ts`](level.seed.ts) | Seed dữ liệu level. |
| [`question-bank.seed.ts`](question-bank.seed.ts) | Sinh ≥ 150 câu hỏi PUBLISHED theo template: 3 role × 3 level × 5 stack. |
| [`role.seed.ts`](role.seed.ts) | Seed dữ liệu role. |
| [`skill-node.seed.ts`](skill-node.seed.ts) | Taxonomy ≥ 200 SkillNode, mỗi node ≥ 3 alias (kể cả tiếng Việt không dấu). |
| [`system-prompt.seed.ts`](system-prompt.seed.ts) | Seed dữ liệu system-prompt. |
| [`technology.seed.ts`](technology.seed.ts) | Seed dữ liệu technology. |
| [`user.seed.ts`](user.seed.ts) | Seed dữ liệu user. |
