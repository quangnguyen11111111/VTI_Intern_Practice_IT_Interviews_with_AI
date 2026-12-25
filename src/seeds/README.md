# `src/seeds/`

<!-- README này được sinh tự động từ dòng "Tác dụng" đầu mỗi file. Khi thêm/xoá file, cập nhật bảng bên dưới. -->

**Thư mục này để làm gì:** Dữ liệu khởi tạo DB (`npm run db:seed` – XOÁ SẠCH rồi seed lại, không chạy trên production).

**Quy ước đặt tên:** Mỗi collection một file `ten.seed.ts`, gọi từ `index.ts`.

## Các file

| File | Tác dụng |
|---|---|
| [`fit-policy.seed.ts`](fit-policy.seed.ts) | Seed dữ liệu fit-policy. FITJ-5: các trọng số v1 tách thành hằng `FIT_POLICY_V1` để script học trọng số dùng làm điểm xuất phát. |
| [`index.ts`](index.ts) | `npm run db:seed`: xoá sạch và seed lại các collection. |
| [`interview-blueprint.seed.ts`](interview-blueprint.seed.ts) | Blueprint mặc định cho mỗi cặp role/level, có slot DISCOVERY. |
| [`level.seed.ts`](level.seed.ts) | Seed dữ liệu level. |
| [`question-bank-curated.data.ts`](question-bank-curated.data.ts) | Dữ liệu 45 câu hỏi biên soạn (3 role × 3 cấp × 5 câu, mã `QC-...`) + 7 câu mở đầu: ý chính có trọng số và alias, 2 câu nối tiếp, đáp án mẫu song ngữ. **Chờ chủ dự án duyệt nội dung.** |
| [`question-bank-misconceptions.data.ts`](question-bank-misconceptions.data.ts) | "Phát biểu sai hay gặp" cho từng ý chính của 45 câu C2 (F-01), gộp vào `CURATED_QUESTIONS`; `AnswerAssessor` dùng để nhận ra câu đủ từ khoá nhưng nói sai. **Chờ chủ dự án duyệt.** |
| [`question-bank-curated.seed.ts`](question-bank-curated.seed.ts) | Ghi câu biên soạn vào QuestionBankItem (PUBLISHED), upsert theo `code`, đổi nội dung thì tăng `version`. |
| [`question-bank.seed.ts`](question-bank.seed.ts) | Sinh 150 câu theo template (3 role × 3 level × 5 stack) ở trạng thái DRAFT, không dùng khi phỏng vấn (C2). |
| [`role.seed.ts`](role.seed.ts) | Seed dữ liệu role. |
| [`skill-node.seed.ts`](skill-node.seed.ts) | Taxonomy ≥ 200 SkillNode, mỗi node ≥ 3 alias (kể cả tiếng Việt không dấu). |
| [`technology.seed.ts`](technology.seed.ts) | Seed danh mục công nghệ (47 mục, mã trùng mã SkillNode để gợi ý thiết lập tự nối kỹ năng JD → công nghệ; upsert theo `code`). |
| [`user.seed.ts`](user.seed.ts) | Seed dữ liệu user. |
