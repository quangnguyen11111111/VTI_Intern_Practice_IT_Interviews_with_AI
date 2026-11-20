# Backend Pattern Guideline

Tài liệu này quy định cấu trúc và cách viết code chuẩn cho phần Backend của dự án.

## 0. Quy ước đặt tên và vị trí file (áp dụng từ 20/11/2026)

Mục tiêu: **nhìn tên file là đoán được nó nằm ở đâu và làm gì**, tìm bằng `Ctrl+P` không phải đoán kiểu viết.

### 0.1 Backend (`src/`)

| Thư mục | Đặt tên | Ví dụ |
|---|---|---|
| `routes/` | `ten-nhom.route.ts` (số ít, không dùng `.routes.ts`); API quản trị bắt đầu `admin-` | `fit.route.ts`, `admin-question-bank.route.ts` |
| `controllers/` | `ten-nhom.controller.ts`, **trùng tên với file route** | `fit.route.ts` ↔ `fit.controller.ts` |
| `validators/` | `ten-nhom.validator.ts` | `interview.validator.ts` |
| `middlewares/` | `ten.middleware.ts` | `auth.middleware.ts` |
| `models/` | `ten-thuc-the.model.ts` (kebab-case, số ít) | `interview-session.model.ts` |
| `repositories/` | `ten-thuc-the.repository.ts`; interface ở `repositories/interfaces/I<Tên>Repository.ts` | `fit-assessment.repository.ts` |
| `services/` | **Mỗi module một thư mục con**; không để file ở gốc `services/`. File chứa class: PascalCase theo tên class. File chỉ chứa hàm/hằng: kebab-case | `services/fit/FitEngine.ts`, `services/ai/prompt-security.ts` |
| `services/interfaces/` | Interface của service: `I<TênService>.ts` | `ILevelService.ts` |
| `services/<module>/providers/` | Nhà cung cấp bên ngoài (AI, STT) + interface chung của chúng | `GeminiAiProvider.ts` |
| `seeds/` | `ten.seed.ts`, gọi từ `index.ts` | `role.seed.ts` |
| `scripts/` | Script chạy tay, kebab-case; đọc env qua `getEnv()`, không đọc `process.env` | `token-baseline-report.ts` |
| `utils/` | Class: PascalCase (`AppError.ts`); hàm: kebab-case (`catch-async.ts`) | |

Các module trong `services/`: `admin`, `ai`, `audit`, `auth`, `catalog` (role/level/technology), `conversation`, `discovery`, `email`, `fit`, `intake`, `interview`, `question`, `quota`, `retention`, `selection`, `speech`, `taxonomy`. Thêm chức năng mới thì đặt vào module phù hợp; chỉ tạo module mới khi không khớp module nào.

### 0.2 Test backend (`tests/`)

- Chia thư mục **theo module giống `services/`**: `tests/fit/`, `tests/interview/`, `tests/auth/`, ...
- Hậu tố bắt buộc: `.unit.test.ts` (một hàm/class), `.integration.test.ts` (DB trong bộ nhớ + API), `.contract.test.ts` (kiểm hợp đồng).
- **Không** đặt tên theo mã ticket (`aip55-...`); đặt theo chức năng được test.
- Code hỗ trợ test để ở `tests/helpers/`, dữ liệu mẫu dạng file để ở `tests/fixtures/`.

### 0.3 Frontend (`client/src/`)

| Thư mục | Đặt tên | Ví dụ |
|---|---|---|
| `pages/` | `TenTrangPage.tsx`, một file một route | `InterviewHistoryPage.tsx` |
| `features/` | Thư mục PascalCase **trùng tên trang** (bỏ hậu tố `Page`) | `features/InterviewHistory/` |
| trong một feature | Component `TenComponent.tsx`, hook `useTen.ts`, kiểu `types.ts`; feature lớn chia `components/`, `hooks/` | `HistoryTable.tsx`, `useInterviewHistory.ts` |
| `services/api/` | `tenNhomApi.ts`; API admin bắt đầu `admin` | `fitApi.ts`, `adminUserApi.ts` |
| test | Đặt **cạnh file được test**, đuôi `.test.ts(x)`; không dùng thư mục `__tests__` | `ConversationRoom.test.tsx` |

### 0.4 Mô tả tiếng Việt (bắt buộc với file mới)

- Dòng đầu mỗi file `.ts/.tsx`: `// Tác dụng: <mô tả ngắn bằng tiếng Việt>` (dòng tiếp theo bắt đầu bằng `//   ` nếu dài).
- Mỗi thư mục có `README.md` tiếng Việt: thư mục để làm gì, quy ước đặt tên, bảng từng file. **Thêm/xoá/đổi tên file thì cập nhật bảng trong README của thư mục đó.**

## 1. Mongoose Models (`src/models/`)

Mỗi Model cần được viết trọn vẹn trong một file theo chuẩn sau:

- **Tên file**: Dạng số ít, kebab-case, kết thúc bằng `.model.ts` (ví dụ: `user.model.ts`, `interview-session.model.ts`).
- **Cấu trúc bên trong file**:
  1. **Interface**: Định nghĩa interface `I[ModelName]` extends `Document` để TypeScript hiểu được cấu trúc.
  2. **Schema**: Định nghĩa `[modelName]Schema` với kiểu dữ liệu, các ràng buộc (`required`, `unique`, `enum`, v.v.) và options (luôn ưu tiên bật `timestamps: true`).
  3. **Indexes**: Khai báo các field cần index (như `email`, `role`, `status`) bằng `schema.index({ field: 1 })` để tối ưu performance truy vấn.
  4. **Model Export**: Khởi tạo và `export default` Model.

**Ví dụ tham khảo**: Xem file [`src/models/user.model.ts`](../src/models/user.model.ts).

## 2. Seeding Dữ Liệu (`src/seeds/`)

Quy trình tạo dữ liệu mẫu (Seeding) được chia thành các file riêng biệt:

- **`[model].seed.ts`**: Chứa hàm thực hiện logic xóa dữ liệu cũ (`deleteMany`) và tạo dữ liệu mới (`insertMany`) cho một collection duy nhất. Nên tận dụng thư viện `@faker-js/faker` để tạo dữ liệu ngẫu nhiên đa dạng (email, tên, mô tả).
- **`index.ts`**: Là file chạy chính, chịu trách nhiệm kết nối đến Database (Mongoose), gọi lần lượt tất cả các hàm seed từ các file `.seed.ts`, và tự động ngắt kết nối khi hoàn tất.

**Cách chạy Seeder:**
Chạy lệnh sau tại thư mục gốc:

```bash
npm run db:seed
```

> [!WARNING]
> Lệnh `db:seed` sẽ tự động xóa sạch dữ liệu cũ trong Database trước khi seed dữ liệu mới. KHÔNG CHẠY TRÊN MÔI TRƯỜNG PRODUCTION.
