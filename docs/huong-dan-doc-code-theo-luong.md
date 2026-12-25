# Hướng dẫn đọc code theo luồng

> **Tài liệu chính để đọc code** (chốt 14/12/2026). Dành cho người mới vào dự án: đọc file này để biết **bắt đầu đọc từ đâu**, **một request đi qua những file nào**, và **mỗi bước xử lý logic gì**.
> Cập nhật: 14/12/2026 (thêm hỏi lại / kéo về câu hỏi / câu kết ở mục 3.8, mic tự động 3.9, phòng gọi video 3.15, máy GPU ở 3.13). Đường dẫn trong tài liệu tính từ thư mục `backend/`.
> **Quy tắc giữ tài liệu đúng:** thêm hoặc đổi một luồng thì sửa mục tương ứng ở đây **và** sơ đồ `src/services/project-map/flows/` (sơ đồ có test bắt buộc khớp code, tài liệu này thì không, nên dễ quên hơn).

## 0. Công cụ đọc code có sẵn

| Công cụ | Dùng khi | Ghi chú |
|---|---|---|
| **Tài liệu này (tài liệu chính)** | Muốn hiểu logic từng luồng và biết đọc file nào tiếp theo | Viết tay, giải thích "tại sao" và công thức. Hai nguồn dưới lệch với tài liệu này thì tin tài liệu này và code |
| **Sơ đồ `/admin/project-map`** (đăng nhập admin) | Muốn bấm từng ô để xem bước nào gọi bước nào | Khai báo ở [src/services/project-map/flows/](../src/services/project-map/flows/), có test kiểm tra file/hàm còn tồn tại nên luôn khớp code |
| ~~`PROJECT_MAP.md`~~ (thư mục gốc workspace) | Chỉ khi cần tra lịch sử: đồ thị import và bảng đổi tên của đợt dọn cấu trúc 20/11/2026 | **Đã đóng băng** (ảnh chụp 20/11/2026, không cập nhật từ 14/12/2026). Thiếu mọi file thêm sau ngày đó. Tra "ai import file X" thì dùng tìm kiếm trong editor |

Ngoài ra, ở đầu các file lõi có khối chú thích **`ĐỌC THEO LUỒNG`** ghi rõ: file được gọi từ đâu (`←`), gọi tiếp đi đâu (`→`), và các bước xử lý chính. Tìm nhanh bằng cách search chuỗi `ĐỌC THEO LUỒNG`.

## 1. Bức tranh tổng thể

```
Trình duyệt (client/src)                                    Server (src)
──────────────────────────                                  ─────────────────────────────────────────────
pages/XxxPage.tsx                                           routes/x.route.ts          ← khai báo URL + chuỗi middleware
  └ features/Xxx/useXxx.ts  (hook: state + gọi API)           └ middlewares/*           ← auth, quota, upload, validate, rate-limit
      └ services/api/xxxApi.ts ── HTTP /api/v1/... ──────►        └ controllers/x.controller.ts   ← đọc req, gọi service, trả JSON
          └ auth/apiClient.ts  (gắn token, tự refresh 401)            └ services/<module>/*       ← nghiệp vụ (phần cần đọc kỹ nhất)
                                                                          ├ repositories/*        ← truy vấn MongoDB
                                                                          ├ models/*              ← schema Mongoose
                                                                          └ services/ai/*         ← gọi AI qua IAiProvider
Việc tốn thời gian (sinh câu hỏi, chấm điểm) KHÔNG làm trong request:
  service ghi OutboxEvent ─► infrastructure/jobs/OutboxDispatcher ─► Agenda job ─► InterviewOperationProcessor ─► SSE báo client
```

**Quy tắc vàng khi lần một tính năng:** bắt đầu từ URL → mở `routes/index.ts` tìm tiền tố → mở file route để thấy middleware và tên hàm controller → controller gọi service nào thì đọc service đó. Ngược lại, từ giao diện: `client/src/App.tsx` → trang → hook `useXxx` → `services/api/xxxApi.ts` → URL.

## 2. Lộ trình đọc cho người mới (khoảng 1 ngày)

1. [src/server.ts](../src/server.ts) và [src/app.ts](../src/app.ts): server khởi động thế nào, request đi qua middleware chung nào (mục 3.1, 3.2).
2. [src/config/di.ts](../src/config/di.ts): danh sách mọi service/repository; tên token `'IXxx'` dùng ở `@inject(...)`.
3. [src/routes/index.ts](../src/routes/index.ts): mọi nhóm API.
4. Luồng chính của sản phẩm, theo đúng thứ tự người dùng đi: **Tải JD/CV (3.4) → Fit (3.5) → Tạo phiên + sinh câu hỏi (3.7) → Hội thoại (3.8) → Chấm điểm (3.10)**.
5. Lớp AI (3.12), vì gần như luồng nào cũng gọi tới.
6. Các luồng còn lại (CV theo JD, giọng nói, phòng gọi video 3.15, admin) đọc khi cần sửa.

---

## 3. Từng luồng

Mỗi luồng gồm: **chuỗi gọi** (đọc theo thứ tự số), **logic chính**, và **đọc tiếp**.

### 3.1. Khởi động server

Chuỗi gọi:
1. [src/server.ts](../src/server.ts) `startServer`: `getEnv()` → `connectDatabase()` → resolve `AgendaJobScheduler` từ container DI.
2. Đăng ký 3 job handler: `GenerateQuestionJobHandler`, `EvaluateAnswersJobHandler`, `TaxonomyProposalJobHandler` ([src/domain/jobs/handlers/](../src/domain/jobs/handlers/)).
3. `jobScheduler.start()`, lên lịch `TAXONOMY_PROPOSAL_SCAN` mỗi 24h.
4. `OutboxDispatcher.start()`: vòng lặp 1 giây đẩy việc từ bảng Outbox sang Agenda (mục 3.7).
5. `app.listen(PORT)`; nhận SIGTERM/SIGINT thì ngừng nhận request mới, dừng dispatcher và Agenda rồi thoát.

Logic chính:
- [src/config/env.ts](../src/config/env.ts) đọc **toàn bộ** biến môi trường một lần và kiểm tra bằng zod; thiếu/sai thì không cho chạy. Muốn thêm biến env: thêm vào schema ở đây và vào `.env.example`.
- MongoDB **bắt buộc Replica Set** vì nhiều chỗ dùng transaction (Outbox, hội thoại, quota, audit).
- `import "./config/di"` phải chạy trước mọi `container.resolve(...)`. Các class `@injectable()` không cần đăng ký tay; chỉ interface (token chuỗi `'IXxx'`) mới phải `container.register` trong `di.ts`.

Đọc tiếp: [src/app.ts](../src/app.ts) (mục 3.2).

### 3.2. Một request đi qua hệ thống

Middleware chung trong [src/app.ts](../src/app.ts) `createApp`, theo đúng thứ tự:
`requestContext` (gán `requestId`) → `httpLogger` (log không kèm query, id thay bằng `:parameter`) → `helmet` (CSP cho Google Sign-In) → `cors` (danh sách origin) → `enforceContentType` (chỉ JSON/form/multipart) → body parser có giới hạn → `/health` → `/api/v1` ([routes/index.ts](../src/routes/index.ts)) → 404 cho `/api/*` → phục vụ `client/dist` → `globalErrorHandler`.

Trong từng route, các "trạm gác" thường xếp theo thứ tự:
1. `authenticate` ([middlewares/auth.middleware.ts](../src/middlewares/auth.middleware.ts)): đọc access token, gắn `req.user`.
2. `authorize('CANDIDATE', ...)` / `requireAdmin`: kiểm tra vai trò.
3. `requireOwnership` ([middlewares/ownership.middleware.ts](../src/middlewares/ownership.middleware.ts)): tài nguyên phải của người gọi, không phải thì **403 `AUTH_FORBIDDEN`**; không tìm thấy tài nguyên thì 404. (Sửa 25/11/2026: bản trước ghi nhầm là luôn trả 404; test `evaluation-retry.integration.test.ts` xác nhận hành vi thật.)
4. `validate(schema)` ([middlewares/validate.middleware.ts](../src/middlewares/validate.middleware.ts)): kiểm tra `body/query/params/headers` bằng zod trong `validators/`.
5. Giới hạn: `RateLimitMiddleware` (số lần / khung thời gian), `InterviewQuotaMiddleware`, `IntakeQuotaMiddleware` (số lượt / ngày).
6. Controller, bọc bởi `catchAsync`.

Xử lý lỗi: code nghiệp vụ `throw new AppError(message, status, code)` ([utils/AppError.ts](../src/utils/AppError.ts)) → `catchAsync` chuyển cho `next(err)` → [middlewares/error.middleware.ts](../src/middlewares/error.middleware.ts) trả `{ success: false, message, code }`. Client hiển thị `message`, xử lý theo `code`.

**Mẫu "saga" hạn mức** (dùng chung cho quota phỏng vấn, tải JD/CV, STT): `reserve` giữ một lượt trước khi làm → response 2xx thì `commit` (trừ hẳn) → lỗi hoặc client ngắt kết nối thì `release` (trả lại lượt). Xem [middlewares/intake-quota.middleware.ts](../src/middlewares/intake-quota.middleware.ts) để thấy đủ 3 bước trong một file.

### 3.3. Đăng nhập và giữ phiên

Chuỗi gọi (đăng nhập email):
1. Client: [pages/LoginPage.tsx](../client/src/pages/LoginPage.tsx) → [auth/apiClient.ts](../client/src/auth/apiClient.ts) `login`.
2. `POST /api/v1/auth/login` → [routes/auth.route.ts](../src/routes/auth.route.ts) → [controllers/auth.controller.ts](../src/controllers/auth.controller.ts).
3. [services/auth/register-login.ts](../src/services/auth/register-login.ts) `loginUser`: so mật khẩu bằng bcrypt. Email không tồn tại vẫn so với `DUMMY_HASH` để thời gian trả lời như nhau (chống dò email).
4. Cấp cặp token: access ngắn hạn + refresh dài hạn. Refresh token lưu dạng băm trong `RefreshToken`. Trình duyệt nhận refresh token qua **cookie HttpOnly** (M7, [utils/refresh-cookie.ts](../src/utils/refresh-cookie.ts)): client gửi header `X-Refresh-Transport: cookie` thì server đặt cookie `SameSite=Strict; Path=/api/v1/auth` và bỏ token khỏi body; không có header (test, script) thì token vẫn đi trong body.

Giữ phiên: mọi lời gọi API đi qua `authenticatedFetch` trong `apiClient.ts`; gặp 401 thì gọi `refreshSession` → `POST /auth/refresh` → [refresh-logout.ts](../src/services/auth/refresh-logout.ts) `refreshAuthTokens` **xoay vòng** token (token cũ bị thu hồi; dùng lại token cũ bị coi là đánh cắp, trừ 10 giây ân hạn khi token kế tiếp chưa ai dùng: F5 giữa lúc refresh, F-20.1). Đăng nhập Google: [google-login.ts](../src/services/auth/google-login.ts) + [GoogleIdentityService.ts](../src/services/auth/GoogleIdentityService.ts) xác minh ID token.

Lưu ý: [services/auth/AuthService.ts](../src/services/auth/AuthService.ts) chỉ là barrel re-export, logic nằm ở 5 file bên cạnh.

### 3.4. Tải và bóc tách JD/CV

Chuỗi gọi (CV; JD tương tự, thay `Cv` bằng `Jd`):
1. Client: [features/InterviewSetup/useFitFlow.ts](../client/src/features/InterviewSetup/useFitFlow.ts) `submitCvFile` → [services/api/intakeApi.ts](../client/src/services/api/intakeApi.ts) `createCandidateProfile`.
2. `POST /api/v1/intake/cv` → [routes/intake.route.ts](../src/routes/intake.route.ts): `authenticate` → `authorize` → **`intakeQuota`** → `uploadMiddleware` (multer, RAM, ≤ 5MB) → `verifyDocumentSignature` (magic bytes) → `validate(intakeCvSchema)`.
3. [controllers/intake.controller.ts](../src/controllers/intake.controller.ts) `createCandidateProfile`: kiểm tra đã đồng ý xử lý CV, đọc chữ bằng [utils/parsers/FileParserFactory.ts](../src/utils/parsers/FileParserFactory.ts) (chạy trong worker cô lập `isolated-parser.ts`), xoá trắng buffer file sau khi đọc.
4. [services/intake/DocumentExtractionService.ts](../src/services/intake/DocumentExtractionService.ts) `extractCandidateProfile`.

Logic của `extractCandidateProfile` (đọc kèm code):
1. **Chặn sớm, 0 token**: [ParseQualityGuard.ts](../src/services/intake/ParseQualityGuard.ts) `evaluate(text, 'CV')` từ chối ảnh scan, chữ rác, bố cục phức tạp, không phải CV, hoặc thực ra là JD. "Giống CV / giống JD" do [DocumentKindClassifier.ts](../src/services/intake/DocumentKindClassifier.ts) đếm nhóm dấu hiệu.
2. **Làm sạch + che PII**: [CvSanitizer.ts](../src/services/intake/CvSanitizer.ts) thay email/SĐT bằng `[REDACTED]` trước khi gửi AI.
3. **Cache theo `sourceHash`** (sha256 của chữ đã làm sạch): cùng người, cùng nội dung → trả bản cũ (kể cả bản người dùng đã sửa), không gọi AI.
4. **Gọi AI** `extractCvSafely` ([services/ai/extraction-prompt.ts](../src/services/ai/extraction-prompt.ts)) với danh sách mã kỹ năng được phép. AI lỗi → **dự phòng lexical** `lexicalExtractCv` (dò tên kỹ năng bằng `SkillNormalizer`: exact → n-gram → fuzzy với alias ≥ 7 ký tự; alias "mơ hồ" như `go`, `rest`, `bi`, `cap` nằm giữa câu cần từ ngữ cảnh, xem [ambiguous-aliases.ts](../src/services/taxonomy/ambiguous-aliases.ts), F-02). F-05: bản lexical chia CV theo tiêu đề mục ([cv-sections.ts](../src/services/intake/cv-sections.ts)); dòng ở kinh nghiệm / dự án / học vấn / chứng chỉ được dò thêm bằng `findAllExact`; nguồn kỹ năng = mục có bằng chứng mạnh nhất, chỉ ở mục Kỹ năng → `SKILL_SECTION`, kèm `listedInSkillsSection`.
5. **Kiểm tra sau trích xuất**: AI khai sai `documentType` → 422; không ra nội dung → `CV_NO_CONTENT`.
6. Đổi mã kỹ năng → `skillId`, tính `strength` 0–1 ([SkillNormalizer.ts](../src/services/taxonomy/SkillNormalizer.ts) `computeStrength`), mã không khớp gom vào `unmappedTerms` (job 24h đề xuất thành kỹ năng mới).
7. **Hậu kiểm kỹ năng (H3, chỉ bản AI)**: [skill-text-verification.ts](../src/services/intake/skill-text-verification.ts) dò tên/alias từng kỹ năng (hoặc kỹ năng con) trong chữ CV bằng `SkillNormalizer.findAllExact`; không thấy → `textVerified: false`, `INFERRED`, bỏ `yearsUsed`, `strength` × 0,5. Bảng duyệt (`ExtractionReview`) hiện nhãn "Không thấy trong CV".
8. Lưu `CandidateProfile`. Từ `EXTRACT-v5` (MATCH-2 bước 3) mỗi kinh nghiệm có thêm `bullets`: tối đa 8 gạch đầu dòng gốc, giữ ngôn ngữ của CV, đã che email / SĐT / link, không có tên công ty. Chỉ dùng để điền sẵn bản "CV theo JD" (mục 3.6); Fit Engine không đọc.

Đọc tiếp: người dùng sửa kết quả (`PATCH /intake/candidate-profiles/:id`, ghi `editHash` mới để Fit không dùng cache cũ; `sourceHash` giữ nguyên nên tải lại vẫn trúng cache bóc tách, P6-14) rồi sang mục 3.5.

### 3.5. Báo cáo độ phù hợp (Fit)

Chuỗi gọi:
1. Client: trang `/fit` "Đối chiếu CV & JD" ([features/CvJdMatch/CvJdMatchForm.tsx](../client/src/features/CvJdMatch/CvJdMatchForm.tsx)) hoặc `/setup`: xác nhận kỹ năng CV ở bước 2 ([steps/Step2UploadCv.tsx](../client/src/features/InterviewSetup/steps/Step2UploadCv.tsx)) → `useFitFlow.computeFitAssessment` → [services/api/fitApi.ts](../client/src/services/api/fitApi.ts) `create`. Kết quả chỉ hiện ở màn hình đối chiếu một trang `/fit/:id` ([pages/CvJdWorkspacePage.tsx](../client/src/pages/CvJdWorkspacePage.tsx), MATCH-2: danh sách yêu cầu dựng bằng [features/CvJdWorkspace/requirementRows.ts](../client/src/features/CvJdWorkspace/requirementRows.ts), CV soạn ngay bên phải); `/setup` tính Fit ngầm để chọn câu hỏi + gợi ý chế độ (08/12/2026).
2. `POST /api/v1/fit-assessments` → [routes/fit.route.ts](../src/routes/fit.route.ts) → [controllers/fit.controller.ts](../src/controllers/fit.controller.ts) `create`.
3. [services/fit/FitAssessmentService.ts](../src/services/fit/FitAssessmentService.ts) `assess`: tải CV, JD, `FitPolicy` đang công bố → tính `inputsHash` (gồm `ENGINE_VERSION` và khoá người phán: `NOJUDGE` hoặc phiên bản prompt + model + nhiệt độ) → có cache thì trả luôn.
4. (FITJ-3, **mặc định tắt**, `FIT_JUDGE_ENABLED`) [FitRequirementJudge.ts](../src/services/fit/FitRequirementJudge.ts) `judge`: [requirement-judgment.ts](../src/services/fit/requirement-judgment.ts) `renderCvForJudge` dựng hồ sơ CV đã bóc tách thành các mục (không có bản tóm tắt AI, dòng liên hệ bị che) → [fit-judge-prompt.ts](../src/services/ai/fit-judge-prompt.ts) (`FITJUDGE-v1`) gọi AI 3 lần song song → mỗi phán quyết cần câu trích có thật trong CV (`locateQuote`) → `combineJudgeRuns` lấy trung vị (≥ 2 phiếu hợp lệ) → `applyJudgments` gắn vào yêu cầu. Tắt / CV hoặc JD bóc tách LEXICAL / cầu dao `fitJudge` mở / dưới 2 lần gọi đạt → không phán, dùng công thức. Kỹ năng mềm không gửi.
5. [services/fit/FitEngine.ts](../src/services/fit/FitEngine.ts) `compute` (hàm thuần, 0 token).
6. [GapClassifier.ts](../src/services/fit/GapClassifier.ts) `classifyGaps`: mỗi yêu cầu chưa đạt → hành động sửa CV (SURFACE / RENAME / CONFIRM / LEARN…). Khớp cha / con: CV ghi kỹ năng **con** của kỹ năng JD cần (PostgreSQL → SQL) thì RENAME; CV chỉ ghi kỹ năng **cha** (React, JD cần Next.js) thì CONFIRM, phải hỏi người dùng (FIT-v2.8).
7. [CvQualityLinter.ts](../src/services/fit/CvQualityLinter.ts) chạy 11 luật trong [rules/](../src/services/fit/rules/).
8. Lưu `FitAssessment` (kèm `requirementJudgments`: mức, câu trích, lý do; `judge`: AI / FALLBACK / OFF). Màn hình `/fit/:id` hiện câu trích "Bằng chứng trong CV" ở dòng yêu cầu ([RequirementList.tsx](../client/src/features/CvJdWorkspace/RequirementList.tsx)).

Công thức trong `FitEngine.compute` (trọng số lấy từ `FitPolicy`, admin sửa được):
- Với mỗi yêu cầu có kỹ năng, lấy kỹ năng CV khớp tốt nhất:
  `m = độKhớp(EXACT/HIERARCHY/RELATED) × hệSốBằngChứng(EXPLICIT/INFERRED) × hệSốGầnĐây(năm dùng cuối) × đủNăm(yearsUsed/minYears) × (0,5 + 0,5 × strength)`.
- F-05: kỹ năng **chỉ được liệt kê** (không có trong kinh nghiệm, dự án, học vấn, chứng chỉ; `listedOnlySkillIds` trong `FitAssessmentService`) → `m = min(m × 0,5; 0,49)`, tức tối đa WEAK_EVIDENCE, lý do `LISTED_ONLY`.
- Yêu cầu không phải kỹ năng (số năm, ngoại ngữ, bằng cấp) dùng `presetMatch` từ [RequirementEvidenceMatcher.ts](../src/services/fit/RequirementEvidenceMatcher.ts); không kiểm chứng được → `UNVERIFIABLE` (không tính vào điểm, báo cáo hỏi người dùng xác nhận).
- FITJ-3: yêu cầu có phán quyết thì `m` lấy theo mức thay cho công thức: DU 1, MOT_PHAN 0,6, CHUYEN_DOI 0,45, KHONG_CO 0 (FITJ-5: ba số đầu đổi được ở `FitPolicy.judgeLevelMatch`, hàm `judgeLevelMatchFor`); mọi câu trích chỉ ở mục Kỹ năng → `min(m × 0,5; 0,49)` như F-05 (`FitEngine.applyJudgment`). "CV theo JD" bỏ phán quyết của yêu cầu đang giả định đã sửa (`withRequirementFixed`), vì phán quyết chấm CV trước khi sửa.
- Trạng thái: `m ≥ 0,8` MET, `≥ 0,5` PARTIAL, `> 0` WEAK_EVIDENCE, `0` MISSING.
- Độ phủ từng nhóm = trung bình có trọng số của `m` trong nhóm MUST / NICE / PLUS. FITJ-5: riêng MUST, `phủMust = (1 − w) × trungBình + w × m nhỏ nhất` với `w = FitPolicy.mustWeakestWeight` (mặc định 0, tức như cũ): một MUST hổng kéo điểm xuống mạnh hơn.
- `điểm = min(100, round(100 × (wMust×phủMust + wNice×phủNice + wDomain×khớpLĩnhVực) × hệSốCấpBậc + thưởngPLUS))`. Thiếu PLUS không bao giờ làm giảm điểm.
- Band theo ngưỡng (STRONG / MODERATE / STRETCH / MISMATCH). Có **blocker** (MUST trọng số cao bị MISSING hoàn toàn, hoặc chỉ được liệt kê: `LISTED_ONLY`, F-05) thì hạ một bậc. FITJ-5: `FitPolicy.blockerMode = 'NONE'` giữ band theo điểm, `hasBlocker` vẫn bật để giao diện cảnh báo (mặc định `DOWNGRADE_BAND` như cũ).
- Chế độ gợi ý: MISMATCH → `CALIBRATED`; STRETCH hoặc dưới 50% MUST đạt MET → `GAP_FOCUSED`; còn lại `TARGET`.

**Đổi bất kỳ logic nào ở đây phải tăng `ENGINE_VERSION`** (trong `FitAssessmentService.ts`, hiện `FIT-v3.0`), vì kết quả được cache theo `inputsHash`. Đo trước khi đổi: `npm run metrics:fit-calibration -- --frozen` (chấm trên bản bóc tách đóng băng, `--no-judge` / `--judge-model` để so cách chấm), xem [docs/metrics/fit-calibration.md](metrics/fit-calibration.md). Học trọng số (FITJ-5, 0 token): `-- --frozen --judge-model gemini-3.8-flash --judge-temperature 0 --save-inputs` lưu đầu vào công thức của 30 cặp, rồi `npm run metrics:fit-learn-weights` ([fit-learn-weights.ts](../src/scripts/fit-learn-weights.ts), lõi [fit-weight-learning.ts](../src/services/fit/fit-weight-learning.ts)) dò trọng số có ràng buộc, kiểm chéo bỏ-một-JD, ghi [fit-weights.md](metrics/fit-weights.md) và bản đề xuất `fit-policy-proposal.json` (không ghi DB, không publish).

Đọc tiếp: `POST /:id/acknowledge` (trang `/fit/:id` gọi khi bấm "Luyện phỏng vấn"; cổng kiểm tra ở server được `/setup` bỏ qua bằng `skipFitReport: true`), `/:id/confirmations` ([CvTailoringService.ts](../src/services/fit/CvTailoringService.ts) `confirm`), mục 3.6 hoặc 3.7.

### 3.6. CV theo JD

Chuỗi gọi (nửa phải màn hình `/fit/:id`; đường cũ `/fit/:id/cv` chuyển về đây): [pages/CvJdWorkspacePage.tsx](../client/src/pages/CvJdWorkspacePage.tsx) → [features/TailoredCv/useTailoredCv.ts](../client/src/features/TailoredCv/useTailoredCv.ts) (tự lưu sau 1,5 giây) → `GET/PUT /fit-assessments/:id/tailored-cv` → [TailoredCvService.ts](../src/services/fit/TailoredCvService.ts).

Logic chính:
- `get`: chưa có bản nháp thì `buildInitialDraft` từ `CandidateProfile` + `buildInserts` (các câu có thể chèn để lấp lỗ hổng). Mục kinh nghiệm lấy sẵn `experiences[].bullets` của hồ sơ; vì nằm trong bản nháp đầu nên `projectTailoredScore` không tính chúng là bằng chứng mới.
- `save`: `sanitizeDraft` (cắt độ dài, che email/SĐT) → lưu vào `FitAssessment.tailoredCv` → `projectTailoredScore` ước tính điểm mới bằng cách chạy lại `FitEngine` trên bản nháp (0 token).
- Viết lại bằng AI: `POST /:id/rewrite-suggestions` → [CvTailoringService.ts](../src/services/fit/CvTailoringService.ts) `suggestRewrite` → [cv-rewrite-prompt.ts](../src/services/ai/cv-rewrite-prompt.ts) → [RewriteGuard.ts](../src/services/fit/RewriteGuard.ts) loại câu bịa số liệu (kể cả số viết bằng chữ) / công nghệ / vai trò lãnh đạo / bối cảnh khách hàng-doanh nghiệp (F-04); không còn câu nào thì dùng `templateRewrite` (câu mẫu có `[chỗ trống]`).
- Câu đề xuất ngay trong CV (MATCH-2 bước 2): "Áp dụng vào CV" chèn câu gợi ý và ghi nó vào danh sách chờ duyệt ([useTailoredCv.ts](../client/src/features/TailoredCv/useTailoredCv.ts) `markInserted`); [CvEditor.tsx](../client/src/features/TailoredCv/CvEditor.tsx) dùng [pendingSuggestions.ts](../client/src/features/TailoredCv/pendingSuggestions.ts) `splitBullets` để vẽ câu đó trong khung nét đứt (sửa tại chỗ, Giữ khi đã điền hết `[...]`, Bỏ thì xoá câu). Danh sách chờ duyệt lưu cùng bản nháp (`tailoredCv.pending`, MATCH-6). Server chấm điểm trên `confirmedDraft(draft)` = bản nháp **bỏ câu chưa Giữ, trả câu gốc về chỗ cũ**, nên điểm chỉ tăng sau khi bấm Giữ; buổi phỏng vấn cũng chỉ dùng phần đã Giữ. File tải về thì vẫn có câu chưa Giữ (trang hỏi lại trước).
- "✨ Gợi ý sửa tất cả" (MATCH-2 bước 4): [SuggestAllBar.tsx](../client/src/features/CvJdWorkspace/SuggestAllBar.tsx) → `useTailoredCv.suggestAll` (lưu bản nháp trước) → `POST /fit-assessments/:id/rewrite-suggestions/all` (hạn mức intake, lỗi thì trả lượt) → [RewriteAllService.ts](../src/services/fit/RewriteAllService.ts) `suggestAll`: một lần gọi AI ([cv-rewrite-batch-prompt.ts](../src/services/ai/cv-rewrite-batch-prompt.ts), `CVREWRITE-BATCH-v2`) cho tối đa 10 câu gợi ý, mỗi mục kèm gạch đầu dòng thật của mục đích; AI chọn viết lại một câu (`basedOn`) hoặc viết câu mới; `auditRewrite` kiểm từng câu với đúng câu gốc, loại cả câu tráo công nghệ (`SWAPPED_SKILL`); câu đạt lưu vào `rewriteSuggestions` kèm `replaces`. `buildInserts` đặt `insert.replaces` khi câu gốc còn nguyên văn; trang đưa các câu AI (`summary.aiKeys`) vào CV bằng `applySuggestion` (thay đúng chỗ câu gốc), Bỏ thì trả câu gốc.
- Thông tin liên hệ của CV theo JD chỉ lưu ở localStorage phía client, không gửi server.

### 3.7. Tạo phiên và sinh câu hỏi (mẫu Outbox)

**Phần đồng bộ (trong request):**
1. Client bước 3 của `/setup` ([steps/Step3ModeAndStart.tsx](../client/src/features/InterviewSetup/steps/Step3ModeAndStart.tsx)) → `interviewApi.setupInterview` (tự thêm `strategy: 'ADAPTIVE'`; luôn gửi `skipFitReport: true`). Đến từ nút "Luyện phỏng vấn" ở `/fit/:id` thì URL là `/setup?fit=<id>`: `useFitFlow(initialFitId)` gọi `GET /fit-assessments/:id` rồi vào thẳng bước 3, không tải lại JD / CV (MATCH-3).
2. `POST /api/v1/interviews` → [controllers/interview.controller.ts](../src/controllers/interview.controller.ts) `createSession` → [InterviewService.ts](../src/services/interview/InterviewService.ts) `createInterviewSession`: kiểm tra báo cáo Fit đã acknowledge (trừ khi `skipFitReport`), vị trí/cấp độ/công nghệ hợp lệ → tạo `InterviewSession` trạng thái **PENDING**.
3. Vào phòng: [hooks/useInterviewSession.ts](../client/src/features/InterviewRoom/hooks/useInterviewSession.ts) thấy PENDING → `POST /interviews/:id/generate` kèm header `Idempotency-Key` (giữ trong sessionStorage nên bấm lại không sinh trùng).
4. Route: `requireOwnership` → rate limit → `InterviewQuotaMiddleware` → controller `generateQuestions` → [InterviewWorkflowService.ts](../src/services/interview/InterviewWorkflowService.ts) `generateQuestions`.
5. Trong **một transaction**: tạo `OperationRecord` (PENDING, khoá chống trùng đã băm) → CAS phiên `PENDING → GENERATING` theo `version` → giữ chỗ `UserQuotaLedger` → ghi `OutboxEvent`. Trả **202** kèm biên nhận.

**Phần chạy nền:**
6. [infrastructure/jobs/OutboxDispatcher.ts](../src/infrastructure/jobs/OutboxDispatcher.ts) `dispatchOnce` (mỗi giây): "nhận khoá" (lease 30 giây) từng sự kiện PENDING bằng `findOneAndUpdate` nguyên tử → `scheduler.enqueue('GENERATE_QUESTIONS', { operationId })` → đánh dấu PUBLISHED. Đẩy lỗi thì lùi thời gian thử lại tăng dần (tối đa 10 lần). Thao tác bị treo quá lâu thì phát lại sự kiện.
7. Agenda gọi [GenerateQuestionJobHandler.ts](../src/domain/jobs/handlers/GenerateQuestionJobHandler.ts) `handle` → [InterviewOperationProcessor.ts](../src/services/interview/InterviewOperationProcessor.ts) `process(id, 'GENERATE_QUESTIONS')`.
8. `process` nhận khoá thao tác (PENDING, hoặc PROCESSING đã hết hạn khoá) → [QuestionSelectionService.ts](../src/services/selection/QuestionSelectionService.ts) `selectForSession`:
   - Phiên có `fitAssessmentId` → [JdCvSessionSelector.ts](../src/services/selection/JdCvSessionSelector.ts): [InterviewPlanBuilder.ts](../src/services/selection/InterviewPlanBuilder.ts) dựng 5 ô **OPENING (dễ hơn 1 bậc) → CV_DEEP_DIVE → JD_TECHNICAL × 2 → SCENARIO (khó hơn 1 bậc)**; ô kỹ thuật lấy từ ngân hàng câu hỏi theo kỹ năng JD; các ô cá nhân hoá do AI viết trong **một** lần gọi ([interview-personalize-prompt.ts](../src/services/ai/interview-personalize-prompt.ts)); AI lỗi thì [CvGroundedQuestionBuilder.ts](../src/services/selection/CvGroundedQuestionBuilder.ts) ghép câu mẫu từ CV (0 token).
   - **CV nào được dùng?** [SelectionDataLoader.ts](../src/services/selection/SelectionDataLoader.ts) gọi [edited-cv.ts](../src/services/selection/edited-cv.ts) `loadEditedCv` (MATCH-4): đối chiếu có bản "CV theo JD" đã lưu thì so với bản nháp đầu và áp phần khác nhau lên hồ sơ gốc (thêm / bớt kỹ năng, mục, câu); câu đề xuất chưa Giữ không tính (`confirmedDraft`, MATCH-6). Câu mới viết có nhắc kỹ năng JD được hỏi ở ô CV_DEEP_DIVE, nhãn "Câu mới trong CV"; luyện nhiều buổi thì các câu mới được hỏi **luân phiên** (`loadClaimHistory` đọc mã câu `provenance.cvClaimKey` của các buổi trước, MATCH-5); kỹ năng mới ghi được chụp vào `conversation.cvSkillIds` nên trả lời yếu thì trang kết quả báo INFLATED. Chưa sửa gì → dùng hồ sơ gốc.
   - Phiên thủ công → blueprint theo vị trí + cấp độ → [SelectionEngine.ts](../src/services/selection/SelectionEngine.ts) chấm và lấp từng ô; thiếu câu thì AI sinh dự phòng.
   - Phiên ADAPTIVE chỉ cần **kế hoạch + câu đầu tiên**; các câu sau chọn trễ ở từng lượt (mục 3.8).
9. `commitGeneratedQuestions` (transaction): lưu câu hỏi, dựng `conversation` ban đầu ([conversation-builder.ts](../src/services/conversation/conversation-builder.ts)), phiên `GENERATING → IN_PROGRESS`, thao tác COMPLETED, chốt quota.
10. Phát `STATE_CHANGED` qua [InterviewEventBus.ts](../src/infrastructure/events/InterviewEventBus.ts) → `GET /interviews/:id/stream` (SSE, controller `streamStatus`) → client [useInterviewSSE.ts](../client/src/features/InterviewRoom/hooks/useInterviewSSE.ts) tải lại phiên.

Lỗi trong `process`: [provider-errors.ts](../src/services/ai/provider-errors.ts) phân loại lỗi tạm thời/vĩnh viễn → tạm thời thì đặt lại PENDING với `nextAttemptAt` lùi dần; hết số lần thử thì phiên → FAILED, trả lại quota: sổ `UserQuotaLedger`, và với sinh câu hỏi còn **hoàn lượt quota phỏng vấn ngày** (`InterviewQuota`, lượt → `REFUNDED`) vì middleware đã chốt lượt lúc trả 202. Vì sao làm vòng vèo như vậy: xem [ADR 003](architecture/adrs/) (không mất lệnh khi server sập, không xử lý trùng, request không treo chờ AI).

### 3.8. Phỏng vấn hội thoại theo lượt

Chuỗi gọi:
1. Client: [features/InterviewRoom/ConversationRoom.tsx](../client/src/features/InterviewRoom/ConversationRoom.tsx) → `interviewApi.answerTurn` → `POST /interviews/:id/turns` (bắt buộc `Idempotency-Key` + `expectedVersion`).
2. Controller `answerTurn` → [services/conversation/ConversationService.ts](../src/services/conversation/ConversationService.ts) `answerTurn`. File này chỉ **điều phối** (SPLIT-1, 14/12/2026); mỗi bước bên dưới nằm ở file riêng trong cùng thư mục: chống gửi lặp và ghi DB ở [turn-store.ts](../src/services/conversation/turn-store.ts), ba nhánh trước khi chấm ở [pre-answer-checks.ts](../src/services/conversation/pre-answer-checks.ts), quyết định lượt ở [TurnPlanner.ts](../src/services/conversation/TurnPlanner.ts), hàm thuần ở [turn-helpers.ts](../src/services/conversation/turn-helpers.ts).

Logic của `answerTurn`:
1. Tính dấu vân tay request; trùng `Idempotency-Key` và trùng nội dung → trả lại kết quả cũ (`turn-store.findReplay`).
2. Kiểm tra phiên: đúng chủ, `IN_PROGRESS`, `version` khớp, đang hỏi đúng câu này; sai → 409 `STATE_CONFLICT`.
   Sau đó, **trước** `planNext`, `pre-answer-checks.runPreAnswerChecks` xét ba nhánh có thể trả lời ngay mà không coi tin nhắn là câu trả lời (14/12/2026):
   - **Câu kết** (`kind: CLOSING`, CLOSE-1) → [closing-responder.ts](../src/services/conversation/closing-responder.ts) `respondToClosing`: tin nhắn kiểu "không ạ, em cảm ơn" (luật 0 token) → chỉ chào kết; có câu hỏi thật → AI ([interview-closing-prompt.ts](../src/services/ai/interview-closing-prompt.ts), chỉ nhận thông tin JD) trả lời, **hậu kiểm 0 token** bỏ câu có con số không có trong JD hoặc nhận xét đậu / trượt → câu mẫu "chưa có thông tin, hãy hỏi nhà tuyển dụng". Lời cuối = trả lời + câu chào (`FAREWELL`), lưu ở `InterviewQuestion.interviewerReply`, trả `closingReply`. Lượt này luôn là FINISH.
   - **Hỏi lại** (CLARIFY-1) → [clarification-responder.ts](../src/services/conversation/clarification-responder.ts) `respondToClarification`: [clarification-detector.ts](../src/services/conversation/clarification-detector.ts) (0 token) phân biệt *câu trả lời* / *hỏi lại* / *xin đáp án* (`intent` của client: `ANSWER` = nút "Gửi lại như câu trả lời", `CLARIFY` = nút "Hỏi lại người phỏng vấn", `AUTO` = server tự đoán). Xin đáp án → câu mẫu từ chối, **không gọi AI**. Hỏi lại → AI ([interview-clarify-prompt.ts](../src/services/ai/interview-clarify-prompt.ts)) làm rõ mà **không được biết ý chính**, hậu kiểm `replyLeaks` chặn lời làm rõ lộ đáp án. Tối đa 2 lần / câu, 6 lần / phiên.
   - **Lạc đề** (REDIRECT-1) → [off-topic-redirect.ts](../src/services/conversation/off-topic-redirect.ts) `checkOffTopic`: chỉ xét câu MAIN / FOLLOW_UP không phải câu mở đầu, câu trả lời ≥ 25 từ và **không trúng ý chính nào** (0 token); qua lọc mới hỏi AI ([interview-relevance-prompt.ts](../src/services/ai/interview-relevance-prompt.ts), chỉ trả nhãn). Chỉ `OFF_TOPIC` mới kéo lại (`PARTIAL` / AI lỗi / quá giờ → đi tiếp: không chắc thì không kéo). Lời kéo lại là câu mẫu trích lại câu hỏi. Tối đa 1 lần / câu, 3 lần / phiên, không tính vào lượt hỏi lại.

   Hỏi lại và kéo lại đều trả `action: CLARIFY` (ghi bằng `turn-store.recordClarification`), **giữ nguyên câu đang hỏi**, lưu vào `InterviewQuestion.clarifications` (outcome `CLARIFIED` / `DECLINED` / `LIMIT` / `REDIRECTED`), `version + 1`, không chấm, không đổi kế hoạch. Mọi lời gọi AI trong lượt (probe, làm rõ, lạc đề, câu kết) chờ tối đa 12 giây, có cầu dao riêng, lỗi thì luôn có câu mẫu.
3. `TurnPlanner.planNext` (ngoài transaction, vì có thể gọi AI):
   - [DemonstratedSkillDetector.ts](../src/services/discovery/DemonstratedSkillDetector.ts): chỉ **đo** kỹ năng nào (của câu hỏi + của CV) được nhắc, bao nhiêu lần, độ sâu bao nhiêu.
   - Sau khi `assessAnswer` cho chất lượng, [skill-evidence.ts](../src/services/discovery/skill-evidence.ts) mới **phân loại** (F-03): trả lời OK/STRONG + nhắc kỹ năng → CONFIRMED (HIDDEN nếu CV không ghi; kỹ năng ngoài câu hỏi cần câu có mô tả cách dùng); trả lời WEAK/SKIPPED hoặc có phát biểu sai (`misconceptionKeyPoints`, F-03 phần 2) → kỹ năng của câu hỏi INFLATED dù có nhắc tên. Gộp cả phiên: một câu đạt thắng INFLATED. Kỹ năng CV lấy từ `conversation.cvSkillIds` (chụp lúc tạo phiên JD+CV).
   - [AnswerAssessor.ts](../src/services/conversation/AnswerAssessor.ts) `assessAnswer` (0 token): `độPhủ = 0,6 × phủÝChính + 0,4 × độCụThể`. Ý chính "trúng" khi **trong cùng một mệnh đề** (câu tách bởi `. ! ?` xuống dòng, rồi tách tiếp bởi `, ;`) có alias kèm một dấu hiệu nữa (alias khác, từ khoá của nhãn, tên khái niệm của câu hỏi), hoặc alias nằm trong một câu là *phát biểu* (≥ 5 từ không thuộc alias / câu hỏi, và câu không phải danh sách từ khoá), hoặc ≥ 2 từ khoá của nhãn (≥ 50% số từ khoá của nhãn đó; mệnh đề trong câu nói thật chỉ cần ≥ 1/3) (F-01: liệt kê từ khoá rời rạc không còn trúng); ý nào có mệnh đề trúng **phát biểu sai hay gặp** (`misconceptions`, F-01 30/11) thì không tính và độ phủ chặn ở 0,45 (vùng xám → hỏi nối tiếp); **không tính alias / từ khoá đã có trong câu hỏi** (H1); câu dưới 12 từ khác nhau bị chặn ở 0,55 (không STRONG); độ cụ thể cộng điểm theo độ dài (số từ khác nhau) và số lần nhắc công nghệ, còn số liệu + ngôi thứ nhất chỉ cộng ở câu về bản thân (OPENING, CV_DEEP_DIVE, DISCOVERY, câu không có ý chính). Câu kỹ thuật có ý chính mà không trúng ý nào bị chặn ở 0,15 (WEAK). Câu kiểu "không biết" bị chặn ở 0,1. Phân loại: `< 0,2` WEAK, `≥ 0,65` STRONG, còn lại OK.
   - [TurnDecider.ts](../src/services/conversation/TurnDecider.ts) `decideTurn` (F-06, 30/11): câu kết → FINISH. Chỉ câu chính chưa được hỏi nối tiếp, còn lượt nối tiếp (tối đa 3/phiên). Câu rơi vào **vùng xám** (0,2 ≤ độ phủ < 0,6) → FOLLOW_UP hỏi vào ý còn thiếu: câu kỹ thuật ưu tiên **AI probe (≤ 2 lần/phiên, nếu cầu dao mở) → câu ngân hàng nhắm đúng ý còn thiếu nặng nhất (`pickGapFollowUp`, theo `targetKeyPointId`) → câu mẫu**; câu mở đầu / DISCOVERY thì câu ngân hàng trước AI. AI lỗi thì dùng câu ngân hàng làm dự phòng. Trả lời **STRONG** → hỏi đào sâu bằng câu ngân hàng `purpose: DEEPEN` (không gọi AI). Không thì NEXT nếu còn ô chính, hết ô thì CLOSING. Lời dẫn theo nguồn thật (`followUpLead(source, intent)`): chỉ câu AI mới nói "điểm bạn vừa nêu".
   - NEXT: `replan` dùng [AdaptivePlanner.ts](../src/services/selection/AdaptivePlanner.ts): điểm tạm = trung bình độ phủ 2 chủ đề gần nhất × 10; `≥ 8` tăng độ khó các ô chưa hỏi 1 bậc, `≤ 4` giảm 1 bậc (tối đa 2 lần/phiên, lệch tối đa ±2). Sau đó `resolveNextMain` chọn câu thật cho ô kế tiếp: ô BANK gọi `QuestionSelectionService.pickAdaptiveBankQuestion` → [AdaptiveQuestionPicker.ts](../src/services/selection/AdaptiveQuestionPicker.ts); ô cá nhân hoá dùng bản nháp AI đã viết sẵn; hết câu thì câu dự phòng theo giai đoạn. Kho cạn hẳn → chuyển sang câu kết.
   - Lời dẫn của người phỏng vấn: [interviewer-lines.ts](../src/services/conversation/interviewer-lines.ts).
4. **Một transaction** (`turn-store.commitTurn`): ghi `OperationRecord` lượt → lưu câu trả lời → chèn câu hỏi kế tiếp → (lượt cuối) `enqueueEvaluation` tạo lệnh chấm qua Outbox, phiên → EVALUATING → cập nhật `conversation` và `version + 1` bằng CAS.
5. Trả `{ action, nextQuestion, conversation: summarizeConversation(...) }` (thêm `clarification` khi `action: CLARIFY`, `closingReply` ở lượt câu kết); tóm tắt **không** chứa ý chính mong đợi (tránh lộ đáp án).

Giới hạn ở [domain/interview/constants.ts](../src/domain/interview/constants.ts): 5 câu chính, tối đa 3 câu nối tiếp, tối đa 2 lần AI probe, hỏi lại 2 / câu và 6 / phiên, kéo lại 1 / câu và 3 / phiên, câu kết không chấm điểm.

Phía client ([ConversationRoom.tsx](../client/src/features/InterviewRoom/ConversationRoom.tsx) giữ trạng thái và gửi lượt; giao diện con ở [InterviewRoom/conversation/](../client/src/features/InterviewRoom/conversation/): bong bóng chat `ChatBubbles.tsx`, ô trả lời + mic `AnswerComposer.tsx`, đồng hồ lượt `useTurnClock.ts`, nhịp chào kết `useFarewellTimer.ts`): `action: CLARIFY` → hiện cặp "Bạn hỏi lại" / lời làm rõ dưới câu hỏi, đọc lời làm rõ, ô trả lời làm mới; server đoán nhầm thì nút "Gửi lại như câu trả lời" gửi đúng nội dung đó với `intent: ANSWER`; lượt câu kết có `closingReply` → phòng **giữ lại một nhịp** hiện / đọc lời chào, bấm "Xem kết quả" (hoặc đọc xong) mới báo phiên EVALUATING lên trang cha.

Đọc tiếp: mục 3.10 (chấm điểm sau lượt cuối).

### 3.9. Trả lời bằng giọng nói

Chuỗi gọi: [voice/useVoiceAnswer.ts](../client/src/features/InterviewRoom/voice/useVoiceAnswer.ts) (ghi âm bằng `MediaRecorder`, tối đa 180 giây) → `POST /interviews/:id/transcribe` (multipart) → `audioUploadSingle` → [controllers/speech.controller.ts](../src/controllers/speech.controller.ts) → [services/speech/TranscriptionService.ts](../src/services/speech/TranscriptionService.ts) `transcribe`.

Logic: kiểm magic bytes ([audio-validation.ts](../src/services/speech/audio-validation.ts)) → chỉ cho câu hỏi đang hỏi → cầu dao `transcribe` → giữ lượt [SttQuotaService.ts](../src/services/quota/SttQuotaService.ts) → provider (`STT_PROVIDER`: Gemini/Mock/Disabled) → hậu xử lý [transcript.ts](../src/services/speech/transcript.ts). Chữ trả về đổ vào ô nhập để người dùng sửa rồi mới gửi như một lượt bình thường. Audio không lưu, bản chữ không ghi log. Đọc câu hỏi dùng `speechSynthesis` của trình duyệt, không qua server (trong phòng gọi video thì người phỏng vấn ảo đọc, mục 3.15).

**Mic tự động trong phòng gọi** (CALL-1): không cần bấm ghi âm. [voice/useVad.ts](../client/src/features/InterviewRoom/voice/useVad.ts) chạy một bộ phát hiện giọng nói (Silero VAD, tự host ở `/vad/`) cho cả buổi → [voice/useTurnTaking.ts](../client/src/features/InterviewRoom/voice/useTurnTaking.ts): ứng viên ngừng nói 1,5 giây → mã hoá WAV ([wav.ts](../client/src/features/InterviewRoom/voice/wav.ts)) → `/transcribe` như trên → nối chữ vào ô trả lời → đếm ngược 3 giây rồi tự gửi (nói tiếp hoặc gõ phím thì huỷ). Ngừng một ý → người phỏng vấn ảo gật đầu (`/avatar/nod`). Ứng viên nói chen lúc người phỏng vấn đang đọc → ngắt lời (`/avatar/interrupt`). Tuỳ chọn lưu ở [useVoicePrefs.ts](../client/src/features/InterviewRoom/voice/useVoicePrefs.ts).

### 3.10. Chấm điểm và trang kết quả

Chuỗi gọi (chạy nền, sau `enqueueEvaluation` ở lượt cuối hoặc nộp bài kiểu cũ):
1. `OutboxDispatcher` → job `EVALUATE_ANSWERS` → [EvaluateAnswersJobHandler.ts](../src/domain/jobs/handlers/EvaluateAnswersJobHandler.ts) → `InterviewOperationProcessor.process(id, 'SUBMIT_ANSWERS')`.
2. Lấy bản nộp + câu hỏi (phiên hội thoại: câu MAIN + FOLLOW_UP có trong bản nộp, bỏ CLOSING) → `loadEvaluationContext` (JD/Fit để chấm theo yêu cầu JD + `feedbackLanguage` = ngôn ngữ của phiên, P3-11: AI chỉ viết nhận xét một ngôn ngữ, code chép vào cả `{en, vi}`).
3. **Bộ đệm (SCORE-1, ADR 006):** [evaluation-cache.ts](../src/services/interview/evaluation-cache.ts) `evaluationCacheKey` = sha256(prompt, provider + model + nhiệt độ, ngữ cảnh JD, từng câu: nội dung, giai đoạn, loại, ý chính, câu trả lời; **không** có id câu) → `readEvaluationCache(userId, …)`. Trúng → dùng lại kết quả cũ, bỏ qua bước gọi AI (0 token, cùng điểm), log `evaluation.cache_hit`. Trượt → bước gọi AI bên dưới, kết quả qua bước 4 thì `writeEvaluationCache` (hạn 30 ngày, xoá cùng tài khoản).
   [prompt-security.ts](../src/services/ai/prompt-security.ts) `evaluateThroughBoundary`: câu trả lời được chuẩn hoá NFKC, che PII, bọc trong vùng `UNTRUSTED_USER_CONTENT` → AI chấm **tất cả câu trong một lần gọi**.
4. [output-validation.ts](../src/services/ai/output-validation.ts) `validateEvaluationResult`: đúng khuôn, chấm đủ và đúng id câu đã gửi, câu bỏ trống bị ép 0. **Điểm tổng do code tự tính** bằng [domain/interview/scoring.ts](../src/domain/interview/scoring.ts) `computeOverallScore`, không lấy số AI đưa:
   `điểmTổng = Σ(điểmCâu × trọngSố) / Σ(trọngSố)`, trọng số OPENING 0,5 · CV_DEEP_DIVE 1 · JD_TECHNICAL 1,5 · SCENARIO 1,5 · câu nối tiếp 0,5 · không có giai đoạn 1.
   4 chiều kỹ năng (radar) chỉ để hiển thị; điểm gộp 4 chiều theo `RUBRIC_WEIGHTS` lệch điểm tổng quá 1,5 → `AiInconsistentOutputError` (được thử lại như lỗi tạm thời).
   **Lộ trình học 0 token (P5-2, 15/12/2026):** AI không còn sinh lộ trình (P5-3). [learning-path.ts](../src/services/interview/learning-path.ts) `loadLearningPath` → `buildLearningPath`: gom điểm các câu theo kỹ năng của câu; trung bình < 4 → High, < 6 → Medium (≥ 6 bỏ); gợi ý nêu ý chính nói sai / còn thiếu (`keyPointReport`); thêm `FitAssessment.learningPlan` (JD cần, CV thiếu) cho kỹ năng chưa được hỏi; tối đa 8 mục. Lỗi → lộ trình rỗng, không làm hỏng việc chấm.
   **Kiểm chéo (SCORE-1):** [score-cross-check.ts](../src/services/interview/score-cross-check.ts) `summarizeScoreChecks` → log `evaluation.score_check` (chỉ số đếm). Quy tắc `crossCheckScore`: `tỉLệÝChính = Σ trọng số ý đã nêu / Σ trọng số` (qua `AnswerAssessor.keyPointReport`); AI ≥ 7 mà tỉ lệ = 0 → `AI_HIGH_NO_KEY_POINTS`; AI ≤ 3 mà tỉ lệ ≥ 0,8 và không nói sai → `AI_LOW_ALL_KEY_POINTS`. Bỏ qua câu kết, mở đầu, dự án CV, câu bỏ trống, câu không có ý chính. Cờ **không đổi điểm**; repository `findById` tính lại khi đọc phiên COMPLETED (`scoreCheckFlag`), trang kết quả hiện ghi chú "Điểm câu này nên xem lại".
5. `commitEvaluation` (transaction): lưu `InterviewEvaluationResult`, ghi điểm/nhận xét vào từng câu, phiên → COMPLETED, chốt quota → phát `STATE_CHANGED`.
6. Client: [pages/InterviewResultPage.tsx](../client/src/pages/InterviewResultPage.tsx) → `GET /interviews/:id` → `InterviewService.getInterviewSession` (repository `forOwner` tự thêm điều kiện chủ sở hữu) → radar, nhận xét, lộ trình học, mục "Theo yêu cầu JD".

**Khi AI chấm lỗi (C1, 25/11/2026):**
1. Lỗi tạm thời (429, timeout, 5xx, output mâu thuẫn) → thử lại tối đa 3 lần, lùi dần. Hết lượt hoặc lỗi vĩnh viễn → `handleProviderFailure`: phiên **FAILED, `failedStage: 'EVALUATION'`**, trả lại quota. **Bản nộp và câu trả lời vẫn còn.**
2. Trước khi chuyển FAILED, `computeProvisionalEvaluation` → [services/interview/provisional-evaluation.ts](../src/services/interview/provisional-evaluation.ts) `buildProvisionalEvaluation`: mỗi câu `AnswerAssessor.assessAnswer` → `điểm = min(6, độPhủ × 10)` (trần 6 vì độ phủ chỉ bắt được các phát biểu sai đã soạn sẵn, không biết hết câu nói đúng hay sai, F-01), câu bỏ trống 0 → điểm tổng bằng cùng `computeOverallScore`. Lưu vào `InterviewSession.provisionalEvaluation` (0 token, **không phải điểm chính thức**).
3. Client: phòng phỏng vấn gặp FAILED + EVALUATION thì chuyển sang trang kết quả → [EvaluationFailedView.tsx](../client/src/features/InterviewResult/components/EvaluationFailedView.tsx): câu trả lời + điểm sơ bộ + nút "Chấm lại bằng AI". Lịch sử hiện "Xem & chấm lại".
4. Bấm nút → `interviewApi.retryEvaluation` → `POST /interviews/:id/evaluation/retry` (Idempotency-Key + `expectedVersion`, không trừ quota ngày) → [InterviewWorkflowService.ts](../src/services/interview/InterviewWorkflowService.ts) `retryEvaluation`: trong một transaction kiểm tra trạng thái/version, tối đa `MAX_EVALUATION_RETRIES_PER_DAY` (3) lần / 24 giờ, sao chép bản nộp lỗi gần nhất → `enqueueEvaluation` (Outbox) → CAS FAILED → EVALUATING. Worker chấm lại bằng đúng bước 1–5 ở trên; thành công thì xoá `provisionalEvaluation`.
5. Phiên FAILED do **sinh câu hỏi** (`failedStage: 'GENERATION'`) vẫn là trạng thái kết thúc: chưa có câu trả lời nào để giữ, người dùng tạo phiên mới.

### 3.11. Lịch sử và thống kê

`/history` và `/analytics` (bộ lọc nằm trên URL) → `GET /interviews/history`, `/interviews/analytics` → `InterviewService` chỉ chuyển tiếp → [repositories/interview.repository.ts](../src/repositories/interview.repository.ts) `findHistory` / `getAnalytics` (aggregation trên các phiên COMPLETED).

### 3.12. Lớp AI

- Hợp đồng `IAiProvider` ở [domain/interview/types.ts](../src/domain/interview/types.ts); 2 cài đặt ở [services/ai/providers/](../src/services/ai/providers/): `GeminiAiProvider` khi chạy thật, `MockAiProvider` khi test (`NODE_ENV=test`), chọn trong [config/di.ts](../src/config/di.ts) (Ollama đã gỡ ở CLEAN-1).
- Mọi lời gọi Gemini (AI và giọng nói) đi qua [providers/gemini-client.ts](../src/services/ai/providers/gemini-client.ts), một thư viện `@google/genai` (SDK-1); `GEMINI_BACKEND=aistudio` (API key) hoặc `vertex` (service account, credit GCP).
- Mỗi prompt một file `*-prompt.ts` với hằng số phiên bản riêng; **sửa prompt thì tăng hằng số đó**.
- Mẫu chung của một lời gọi AI: dựng prompt (bọc dữ liệu người dùng bằng `delimit`) → `providerRetry` (3 lần, có thời hạn) → kiểm tra JSON bằng zod → lỗi thì `AiAvailabilityService.recordFailure` (3 lỗi liên tiếp ngắt 2 phút) và **luôn có phương án không cần AI** (lexical, câu mẫu, ngân hàng câu hỏi).
- Token mỗi lần gọi ghi vào `ProviderUsageAttempt` (`npm run metrics:token-baseline` đọc bảng này).

### 3.13. Admin

Mọi trang admin cùng một khuôn: `pages/AdminXxxPage.tsx` → `features/AdminXxx/hooks/*` → `services/api/adminXxxApi.ts` → `routes/admin-xxx.route.ts` (`requireAdmin`) → `controllers/admin-xxx.controller.ts` → service. Thao tác ghi quan trọng đi qua [services/audit/audited-mutation.ts](../src/services/audit/audited-mutation.ts) `runAuditedMutation` (dữ liệu và dòng audit trong cùng transaction).

| Trang | Service chính |
|---|---|
| `/admin/users` | [admin/AdminUserService.ts](../src/services/admin/AdminUserService.ts) |
| `/admin/metrics` | [admin/AdminMetricsService.ts](../src/services/admin/AdminMetricsService.ts) |
| `/admin/skill-taxonomy` | [taxonomy/SkillNodeService.ts](../src/services/taxonomy/SkillNodeService.ts) (sửa xong gọi `SkillNormalizer.invalidateCache`) |
| `/admin/taxonomy` | [catalog/](../src/services/catalog/) Role / Level / Technology |
| `/admin/fit-policy` | trọng số cho `FitEngine` (mục 3.5) |
| `/admin/question-bank` | [question/QuestionBankAdminService.ts](../src/services/question/QuestionBankAdminService.ts), AI soạn nháp `QuestionAuthoringService`, AI rà soát `QuestionReviewService` |
| `/admin/blueprints` | [question/InterviewBlueprintService.ts](../src/services/question/InterviewBlueprintService.ts) |
| `/admin/project-map` | [project-map/](../src/services/project-map/) (đọc JSON đã sinh sẵn) |
| `/admin/avatar-server` | [avatar/vm/AvatarVmService.ts](../src/services/avatar/vm/AvatarVmService.ts): bật / tắt máy GPU người phỏng vấn ảo qua Compute Engine (mục 3.15) |

### 3.14. Phỏng vấn kiểu bài thi (5 câu, nộp một lần)

Phiên không phải ADAPTIVE hiện đủ 5 câu cùng lúc ([InterviewRoom.tsx](../client/src/features/InterviewRoom/InterviewRoom.tsx)), tự lưu nháp (`/progress`, [useAutosave.ts](../client/src/features/InterviewRoom/hooks/useAutosave.ts) gửi `expectedVersion`) → `InterviewWorkflowService.saveProgress`, nộp một lần (`/submit`, `Idempotency-Key` + `expectedVersion`) → `InterviewWorkflowService.submitAnswers` → Outbox như mục 3.10.

M1 (25/11/2026): đã gỡ nhánh cũ không có `Idempotency-Key` / `expectedVersion` (`InterviewService` cũ + State pattern). Validator bắt buộc các trường này, thiếu thì 400. (Bản trước của mục này ghi nhầm rằng tự lưu nháp vẫn đi nhánh cũ: thực ra `/progress` rẽ theo `expectedVersion` và client luôn gửi.) Vòng đời trạng thái: xem chú thích `InterviewStatus` trong [domain/interview/types.ts](../src/domain/interview/types.ts).

### 3.15. Phòng gọi video với người phỏng vấn ảo (CALL-1, AVATAR-1)

Phiên ADAPTIVE có thể "Vào phòng gọi": người phỏng vấn ảo mặt người nói qua WebRTC từ một máy GPU riêng. **Buổi phỏng vấn, chấm điểm vẫn đi đúng luồng 3.8 / 3.10**; phòng gọi chỉ thay cách hiện câu hỏi và cách trả lời (mic tự động, mục 3.9).

Chuỗi gọi:
1. Client: [ConversationRoom.tsx](../client/src/features/InterviewRoom/ConversationRoom.tsx) chế độ gọi → [call/CallStage.tsx](../client/src/features/InterviewRoom/call/CallStage.tsx) (khung video, [SelfView.tsx](../client/src/features/InterviewRoom/call/SelfView.tsx) camera chỉ hiện trên máy mình) → [call/useAvatarCall.ts](../client/src/features/InterviewRoom/call/useAvatarCall.ts).
2. `useAvatarCall.connect`: `GET /interviews/:id/avatar/status` → tạo `RTCPeerConnection` chỉ nhận → `POST /avatar/session` (gửi SDP offer) → nhận answer → video chạy.
3. Server: [routes/interview.route.ts](../src/routes/interview.route.ts) (`/:id/avatar/*`, hạn mức `RATE_LIMIT_AVATAR_*`) → [controllers/avatar.controller.ts](../src/controllers/avatar.controller.ts) → [services/avatar/AvatarService.ts](../src/services/avatar/AvatarService.ts).

Logic của `AvatarService`:
- `open`: chuyển SDP sang máy dựng hình ([providers/LiveTalkingAvatarRenderer.ts](../src/services/avatar/providers/LiveTalkingAvatarRenderer.ts)), nhớ cặp "phiên phỏng vấn ↔ phiên máy GPU" trong bộ nhớ.
- `speak`: **trình duyệt chỉ gửi `questionId`, không gửi văn bản**. Server tự lấy chữ của câu đang hỏi (`part: QUESTION`), lời làm rõ mới nhất (`CLARIFICATION`) hoặc lời chào kết đã lưu (`FAREWELL`, cho phép trong 5 phút sau lượt cuối) → giọng Google Cloud TTS ([tts/GoogleCloudTextToSpeechProvider.ts](../src/services/avatar/tts/GoogleCloudTextToSpeechProvider.ts), có cache) → máy GPU dựng môi / mặt theo âm thanh.
- `interrupt`, `nod` (gật đầu, cách nhau ≥ 3 giây, lỗi thì bỏ qua).
- Máy GPU lỗi → 503 `AVATAR_UNAVAILABLE` + cầu dao `avatar` → client chuyển **chế độ dự phòng**: ảnh tĩnh + giọng trình duyệt, buổi phỏng vấn vẫn chạy bình thường. `AVATAR_PROVIDER` không bật thì luôn ở chế độ dự phòng.

Máy GPU: VM Google Cloud L4 chạy server Ditto ([scripts/avatar-server/vm/ditto_server.py](../scripts/avatar-server/vm/ditto_server.py)), giữ nguyên API kiểu LiveTalking. Bật / tắt bằng `scripts/avatar-server/avatar-server.sh` hoặc trang admin `/admin/avatar-server` (AVATAR-1): [admin-avatar-server.controller.ts](../src/controllers/admin-avatar-server.controller.ts) → [avatar/vm/AvatarVmService.ts](../src/services/avatar/vm/AvatarVmService.ts) → [GoogleComputeAvatarVmGateway.ts](../src/services/avatar/vm/GoogleComputeAvatarVmGateway.ts) (service account riêng, chỉ được xem / bật / tắt VM). Tắt chỉ **dừng** máy, không xoá. Chi tiết vận hành: [scripts/avatar-server/README.md](../scripts/avatar-server/README.md).

### 3.16. Thực nghiệm chọn câu hỏi (P6-B, chạy tay)

Không phải luồng người dùng: script so sánh 3 chiến lược chọn câu (RANDOM / FIXED / ADAPTIVE) trên ứng viên mô phỏng để trả lời "chọn câu thích ứng có tốt hơn chọn ngẫu nhiên / bộ cố định không". 0 token, không DB, chạy lại cùng seed ra y hệt. Lệnh: `npm run metrics:selection-experiment`, báo cáo [docs/metrics/selection-strategy-experiment.md](metrics/selection-strategy-experiment.md).

Chuỗi gọi:
1. [scripts/selection-experiment.ts](../src/scripts/selection-experiment.ts) đọc tham số → [selection-experiment/harness.ts](../src/scripts/selection-experiment/harness.ts) `runExperiment`: kho câu = ngân hàng biên soạn 45 câu (3 role), mỗi role sinh 50 ứng viên.
2. [simulated-candidates.ts](../src/scripts/selection-experiment/simulated-candidates.ts): mỗi ứng viên có θ[kỹ năng] ∈ [0,1] và CV tự khai; điểm một câu = 10 · σ(8 · (θ − b(độ khó))) + nhiễu Gauss (SD 1), làm tròn 0,5. Kỹ năng θ < 0,4 là "lỗ hổng thật".
3. [strategies.ts](../src/scripts/selection-experiment/strategies.ts) `runSession`: RANDOM xáo trộn; FIXED lấy cùng 5 câu gần độ khó blueprint nhất; ADAPTIVE gọi đúng `fillOneSlot` ([AdaptiveQuestionPicker.ts](../src/services/selection/AdaptiveQuestionPicker.ts)) và `AdaptivePlanner.replan` như phỏng vấn thật, mang lịch sử điểm giữa các buổi.
4. [metrics.ts](../src/scripts/selection-experiment/metrics.ts): 5 chỉ số trên 3 buổi của một ứng viên (độ phủ kỹ năng, tỉ lệ lặp câu, độ khớp độ khó, phát hiện lỗ hổng, sai số ước lượng θ).
5. `harness` lặp 20 seed, tính chênh lệch cặp có khoảng tin cậy 95%, chạy thêm ADAPTIVE với `recencyPenalty` 1,5 (phân tích độ nhạy) rồi ghi báo cáo.

Muốn thử trọng số khác: truyền `weights` vào `runCandidate` (chỉ ảnh hưởng thực nghiệm, không đổi production).

---

## 4. Muốn sửa X thì vào đâu

| Muốn | Sửa ở | Nhớ làm thêm |
|---|---|---|
| Thêm endpoint | `routes/` → `validators/` → `controllers/` → `services/` | Cập nhật `docs/openapi.yaml`, khai báo trên sơ đồ `project-map/flows/` rồi `npm run project-map:generate` |
| Đổi cách chấm Fit | `services/fit/FitEngine.ts`, `GapClassifier.ts` | Tăng `ENGINE_VERSION` |
| Đổi nội dung một prompt | `services/ai/*-prompt.ts` | Tăng hằng số phiên bản của prompt đó |
| Đổi luật hỏi nối tiếp / đổi độ khó | `conversation/TurnDecider.ts`, `AnswerAssessor.ts`, `selection/AdaptivePlanner.ts` | Hằng số giới hạn ở `domain/interview/constants.ts` |
| Đổi số câu hỏi | `domain/interview/constants.ts` `QUESTION_COUNT` | Không hardcode số câu ở chỗ khác |
| Đổi cách quyết định câu tiếp theo (hỏi nối tiếp, đổi độ khó, chọn câu kế) | `conversation/TurnPlanner.ts` (gọi `TurnDecider.ts`, `AnswerAssessor.ts`) | `ConversationService.ts` chỉ điều phối, ít khi phải sửa |
| Đổi giao diện phòng chat (bong bóng, ô trả lời, đầu phòng) | client `InterviewRoom/conversation/` | Trạng thái và gửi lượt vẫn ở `ConversationRoom.tsx` |
| Đổi cách xử lý hỏi lại / lạc đề / câu kết | `conversation/clarification-responder.ts`, `off-topic-redirect.ts`, `closing-responder.ts`; câu mẫu ở các file đó và `interviewer-lines.ts` | Giới hạn số lần ở `domain/interview/constants.ts`; sửa prompt thì tăng `INTERVIEW_CLARIFY` / `RELEVANCE` / `CLOSING_PROMPT_VERSION` |
| Đổi lời dẫn của người phỏng vấn | `conversation/interviewer-lines.ts` | Có cả bản vi và en |
| Đổi thời gian ngừng nói / đếm ngược tự gửi | client `voice/vadEngine.ts` (`DEFAULT_SILENCE_MS`), `voice/useTurnTaking.ts` (`COUNTDOWN_MS`) | |
| Đổi giọng / ảnh người phỏng vấn ảo | env `AVATAR_*` (giọng Cloud TTS), `scripts/avatar-server/vm/` (ảnh, server Ditto) | `avatar-server.sh reload` để đẩy bản mới lên VM |
| Đổi hạn mức / rate limit | Biến env trong `config/env.ts` + `.env.example` | |
| Thêm biến môi trường | `config/env.ts` (schema zod + kiểu `AppEnv`) | `.env.example` |
| Thêm job nền | class theo `domain/jobs/IJobHandler.ts`, đăng ký trong `server.ts` | |
| Thêm file mới | Đúng thư mục theo `docs/backend-pattern.md` mục 0 | Dòng `// Tác dụng:` ở đầu file, cập nhật `README.md` của thư mục |

## 5. Code có chủ đích nhưng chưa bật

- **Dọn dữ liệu theo retention** ([services/retention/DataRetentionService.ts](../src/services/retention/DataRetentionService.ts) `runRetentionBatch`): đã viết và có test, nhưng **chưa có job hay script nào gọi**. Mặc định chỉ chạy thử (dry run) vì `RETENTION_MUTATION_ENABLED=false`. Muốn bật: viết script hoặc job gọi hàm này, đặt `RETENTION_MUTATION_ENABLED=true` và `RETENTION_APPROVAL_ID`. Chính sách: [data-retention.md](data-retention.md).
- **Ollama**: đã gỡ ở CLEAN-1 (14/12/2026); trước đây là provider thử nghiệm chạy AI trên máy, không dùng ở production.
- ~~Nhánh không có `Idempotency-Key`~~: **đã gỡ ngày 25/11/2026 (M1)**, xem mục 3.14 và ADR 003 phần cập nhật.

## 6. Nhật ký dọn dẹp 25/11/2026

Phân tích bằng TypeScript compiler API (đồ thị import từ `server.ts`, `seeds/index.ts`, `scripts/*` và mọi test; tìm tham chiếu của từng export) cho kết quả: không có file nào mồ côi; các mục dưới đây đã xử lý.

- **Gắn hạn mức tải JD/CV** (`IntakeQuotaMiddleware`): đã viết từ P1-26 nhưng chưa route nào dùng, nên `DAILY_INTAKE_QUOTA` không có hiệu lực. Nay gắn vào `POST /intake/jd` và `POST /intake/cv`, có test qua route thật.
- Xoá import thừa: `InterviewService` trong `config/di.ts`, `IJobScheduler` trong `server.ts`, `bcrypt` trong `auth/auth-shared.ts`.
- Xoá hàm/kiểu không ai dùng: `safeShortText` (extraction-prompt), `InterviewQuestionPayload` (domain types), `PersonalizedQuestionType`, `ACCEPTED_AUDIO_MIME_TYPES`, `interviewAnswersSchema` (chỉ test dùng; test chuyển sang schema thật `interviewProgressSchema`), tham số thừa `slot` của `toSelectedQuestion`.
- Client: xoá `AnalyticsCatalogs`, `HistoryCatalogs`, `HistoryDisplayMaps`, `historyDefaults`, `historySortOptions` (không ai import).
- Giữ lại có chủ đích: `DataRetentionService` (mục 5), các export chỉ dùng trong test để kiểm thử (`_clearGoogleJwksCache`, `_resetGoogleIdentityLoader`, `testFakes.ts`).
