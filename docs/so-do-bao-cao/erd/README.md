# `so-do-bao-cao/erd/` – Sơ đồ thực thể – quan hệ (mục 3.8 báo cáo)

**Thư mục này để làm gì:** mã PlantUML và ảnh của 9 ERD mức logic cho cơ sở dữ liệu MongoDB, kèm danh sách collection và bảng mô tả trường để chép vào báo cáo. Góc nhìn: **Design** (thiết kế logic). Đã đối chiếu từng trường với `backend/src/models/*.model.ts` ngày 22/12/2026.

| File | Mã | Nội dung |
|---|---|---|
| [H3-41-erd-tong-quan.puml](H3-41-erd-tong-quan.puml) | H3.41 | 24 collection chia 6 nhóm, chỉ tên và quan hệ chính giữa các nhóm. Rộng 1800 px: đặt ở **trang ngang** |
| [H3-42-erd-nguoi-dung-bao-mat.puml](H3-42-erd-nguoi-dung-bao-mat.puml) | H3.42 | Người dùng, phiên đăng nhập, mã khôi phục mật khẩu, nhật ký kiểm toán |
| [H3-43-erd-danh-muc-ky-nang.puml](H3-43-erd-danh-muc-ky-nang.puml) | H3.43 | Vị trí, cấp độ, công nghệ, cây kỹ năng |
| [H3-44a-erd-ho-so-jd-cv.puml](H3-44a-erd-ho-so-jd-cv.puml) | H3.44a | Hồ sơ JD (nhúng yêu cầu) và hồ sơ CV (nhúng kỹ năng) |
| [H3-44b-erd-doi-chieu-cv-jd.puml](H3-44b-erd-doi-chieu-cv-jd.puml) | H3.44b | Kết quả đối chiếu, CV theo JD, chính sách chấm độ phù hợp |
| [H3-45-erd-ngan-hang-cau-hoi.puml](H3-45-erd-ngan-hang-cau-hoi.puml) | H3.45 | Câu hỏi trong ngân hàng (nhúng ý chính, câu nối tiếp), khung buổi phỏng vấn |
| [H3-46-erd-buoi-phong-van.puml](H3-46-erd-buoi-phong-van.puml) | H3.46 | Buổi phỏng vấn, câu hỏi trong buổi, bài nộp, kết quả chấm |
| [H3-47a-erd-xu-ly-tin-cay.puml](H3-47a-erd-xu-ly-tin-cay.puml) | H3.47a | Thao tác chống gửi lặp, sự kiện outbox, sổ cái hạn mức AI |
| [H3-47b-erd-han-muc-ngay.puml](H3-47b-erd-han-muc-ngay.puml) | H3.47b | Hạn mức ngày: buổi phỏng vấn, tải JD/CV, nhận dạng giọng nói |
| `out/*.png`, `out/*.svg` | | Ảnh xuất (chèn SVG vào Word cho nét) |

Render: xem [../README.md](../README.md), dùng `-w /data/erd`.

## Quy ước ký pháp (đặt dưới Hình H3.41 trong báo cáo)

| Ký hiệu | Ý nghĩa |
|---|---|
| Ô có tên tiếng Anh + dòng nghiêng tiếng Việt | Một collection (tên lớp model). Phần trên vạch kép là khoá `_id` |
| `●` trước trường | Trường bắt buộc; không có chấm là trường được để trống |
| `«unique»` | Có chỉ mục duy nhất. Chỉ mục duy nhất ghép nhiều trường ghi trong chú giải của hình |
| `[ ]` | Mảng tài liệu nhúng, chi tiết ở bảng mô tả |
| `{ a, b }` | Đối tượng nhúng nhỏ, liệt kê tên thành phần |
| Ô viền đứt `«nhúng»` + đường nét đứt | Tài liệu nhúng: lưu bên trong tài liệu cha, không có collection riêng, bị xoá cùng cha |
| Đường nét liền, crow's foot | Tham chiếu ObjectId giữa hai collection. MongoDB **không có khoá ngoại**: toàn vẹn tham chiếu do tầng service kiểm tra (ví dụ kiểm quyền sở hữu, xoá dây chuyền khi xoá JD/CV hoặc xoá tài khoản trong một transaction) |
| `||` · `o|` · `o{` · `|{` | Đúng một · không hoặc một · không hoặc nhiều · một hoặc nhiều |
| Ô nền xám `«nhóm khác»` | Thực thể vẽ chi tiết ở hình nhóm khác |
| Viền đậm (chỉ H3.41) | Hai thực thể trung tâm: kết quả đối chiếu và buổi phỏng vấn |

## Danh sách collection (30 = số model trong code)

Không model nào khai báo tên collection, nên tên thật là tên model viết thường, số nhiều (quy tắc mặc định của Mongoose).

| Nhóm | Collection | Hình |
|---|---|---|
| Người dùng và bảo mật | `users`, `refreshtokens`, `passwordresetotps`, `auditlogs` | H3.42 |
| Danh mục và kỹ năng | `roles`, `levels`, `technologies`, `skillnodes` | H3.43 |
| Hồ sơ JD, CV và đối chiếu | `jobrequirementprofiles`, `candidateprofiles`, `fitassessments`, `fitpolicies` | H3.44a, H3.44b |
| Ngân hàng câu hỏi | `questionbankitems`, `interviewblueprints` | H3.45 |
| Buổi phỏng vấn | `interviewsessions`, `interviewquestions`, `interviewsubmissions`, `interviewevaluationresults` | H3.46 |
| Xử lý tin cậy và hạn mức | `operationrecords`, `outboxevents`, `userquotaledgers`, `interviewquotas`, `intakequotas`, `sttquotas` | H3.47a, H3.47b |
| **Kỹ thuật, không vẽ** | `aisettings` (cầu dao theo thao tác AI), `apiratelimits`, `passwordresetratelimits` (giới hạn tần suất), `providerusageattempts` (nhật ký gọi AI, đo token), `evaluationcaches` (bộ đệm kết quả chấm), `retentionruns` (lần chạy dọn dữ liệu) | chỉ liệt kê |

Sáu collection kỹ thuật không vẽ vì không mang khái niệm nghiệp vụ và không tham chiếu tới thực thể nghiệp vụ nào (trừ `providerusageattempts` ghi kèm mã người gọi để đo chi phí). Nêu chúng ở mục 3.8 bằng một câu và bảng này là đủ.

## Thuyết minh gợi ý

- **H3.41.** Cơ sở dữ liệu gồm 24 collection nghiệp vụ chia sáu nhóm. Đọc từ trên xuống: người dùng sở hữu hồ sơ JD và CV; mỗi cặp JD–CV sinh một kết quả đối chiếu; buổi phỏng vấn có thể dựa trên một kết quả đối chiếu và chứa các câu hỏi lấy từ ngân hàng. Danh mục kỹ năng là "từ điển" dùng chung cho JD, CV và ngân hàng câu hỏi. Nhóm xử lý tin cậy và hạn mức bao quanh buổi phỏng vấn để bảo đảm mỗi thao tác chỉ chạy một lần và không vượt hạn mức ngày.
- **H3.42.** Một người dùng có nhiều phiên đăng nhập. Mỗi lần làm mới, mã cũ bị thu hồi và trỏ tới mã thay thế (`replacedByJti`), nên phát hiện được mã bị dùng lại. Mã khôi phục mật khẩu lưu dạng băm, kể cả email, và `userId` để trống khi email không tồn tại, nhằm không lộ tài khoản nào có thật. Nhật ký kiểm toán ghi người thực hiện của mọi thao tác quản trị.
- **H3.43.** Kỹ năng tạo thành cây qua `parentId` (ví dụ React thuộc JavaScript) và có quan hệ "liên quan" nhiều–nhiều qua `relatedIds`. Cây này cho phép chấm khớp theo ba mức: đúng tên, theo cha–con, theo liên quan. Kỹ năng do bộ hẹn giờ đề xuất mang trạng thái `PENDING_REVIEW` cho tới khi quản trị viên duyệt (Hình H3.15).
- **H3.44a.** Hồ sơ JD và CV là bản bóc tách có cấu trúc từ tệp tải lên; hệ thống không lưu tệp gốc lẫn văn bản thô. Yêu cầu JD và kỹ năng CV đều quy về `SkillNode`, nhờ đó hai tài liệu viết khác chữ vẫn so được với nhau. `sourceHash` duy nhất theo người dùng giúp tải lại cùng tệp thì dùng lại kết quả cũ.
- **H3.44b.** Kết quả đối chiếu nhúng kết quả từng yêu cầu, gợi ý xử lý lỗ hổng và bản CV theo JD. Kết quả này ghi lại phiên bản chính sách chấm (`fitPolicyVersion`) và phiên bản bộ máy chấm (`engineVersion`), nên kết quả cũ vẫn giải thích được sau khi chính sách đổi. `previousAssessmentId` nối các lần đối chiếu lại để so tiến bộ.
- **H3.45.** Mỗi câu hỏi nhúng danh sách ý chính có trọng số (tổng bằng 1 mới được phát hành) và các câu nối tiếp. Câu nối tiếp có thể trỏ tới một câu khác trong ngân hàng (`questionRef`). Khung buổi phỏng vấn gắn với một cặp vị trí–cấp độ và quy định số câu, phân bố độ khó, hạn mức theo loại câu.
- **H3.46.** Buổi phỏng vấn nhúng trạng thái hội thoại (kế hoạch các ô câu hỏi, số câu đã hỏi, độ khó đang lệch bao nhiêu). Câu hỏi trong buổi là bản chụp câu ngân hàng tại thời điểm hỏi, nên sửa ngân hàng sau đó không làm sai lịch sử. Câu nối tiếp trỏ về câu chính qua `parentQuestionId`. Cuối buổi hệ thống tạo một bài nộp; kết quả chấm gắn với bài nộp qua `resultRef`, và chấm lại tạo bài nộp phiên bản mới.
- **H3.47a.** Mỗi yêu cầu thay đổi buổi phỏng vấn tạo một bản ghi thao tác, duy nhất theo (người gọi, đường dẫn, khoá chống lặp), nên gửi lặp trả lại cùng kết quả. Việc cần AI được ghi thành sự kiện outbox trong cùng transaction, rồi tiến trình nền lấy ra xử lý có lease và thử lại. Sổ cái hạn mức AI ghi số đơn vị giữ trước và token thực dùng của từng thao tác.
- **H3.47b.** Ba loại hạn mức ngày có cùng khuôn: một tài liệu cho mỗi (người dùng, ngày). Hai hạn mức có giữ chỗ dùng mảng lượt giữ chỗ nhúng để trừ trước và hoàn lại khi xử lý lỗi (mẫu saga reserve–commit–release).

## Bảng mô tả trường (13 collection chính)

Cột "Ràng buộc": BB = bắt buộc, DN = duy nhất, TC = tham chiếu (kiểm ở tầng ứng dụng). Các trường `createdAt`, `updatedAt` (Mongoose `timestamps`) có ở mọi collection và không lặp lại.

### `users`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `_id` | ObjectId | Khoá | |
| `email` | String | BB, DN | Email đăng nhập, lưu chữ thường |
| `passwordHash` | String | | Băm mật khẩu; trống với tài khoản chỉ đăng nhập Google |
| `googleSubject` | String | DN (khi có) | Mã định danh tài khoản Google |
| `fullName` | String | BB | Họ tên |
| `role` | Enum | BB | `CANDIDATE` (ứng viên) / `ADMIN` (quản trị viên) |
| `status` | Enum | BB | `ACTIVE` / `LOCKED` (bị khoá) |
| `authVersion` | Number | BB | Tăng khi đổi mật khẩu / đăng xuất mọi nơi, làm mọi access token cũ mất hiệu lực |
| `cvConsentAt` | Date | | Thời điểm đồng ý cho xử lý CV; trống thì không được tải CV |

### `refreshtokens`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `userId` | ObjectId | BB, TC → users | Chủ phiên |
| `sessionId` | String | BB | Nhóm các mã cùng một lần đăng nhập |
| `tokenHash` | String | BB, DN | Băm của refresh token (không lưu mã gốc) |
| `jti` | String | BB, DN | Mã định danh token |
| `isRevoked` | Boolean | BB | Đã thu hồi |
| `replacedByJti` | String | | Mã thay thế sau lần làm mới, dùng phát hiện dùng lại |
| `expiresAt` | Date | BB | Hết hạn |

### `skillnodes`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `code` | String | BB, DN | Mã kỹ năng |
| `name` | { en, vi } | BB | Tên song ngữ |
| `kind` | Enum | BB | Loại: ngôn ngữ, framework, công cụ, khái niệm… |
| `aliases` | String[] | BB | Cách viết khác, dùng để chuẩn hoá chữ trong JD/CV |
| `parentId` | ObjectId | TC → skillnodes | Kỹ năng cha |
| `relatedIds` | ObjectId[] | TC → skillnodes | Kỹ năng liên quan |
| `technologyId` | ObjectId | TC → technologies | Công nghệ chứa kỹ năng |
| `roleIds` | ObjectId[] | TC → roles | Vị trí thường cần kỹ năng |
| `marketWeight` | Number | BB | Mức phổ biến trên thị trường |
| `status` | Enum | BB | `ACTIVE` / `PENDING_REVIEW` / `INACTIVE` |

### `jobrequirementprofiles`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `userId` | ObjectId | BB, TC → users | Chủ hồ sơ |
| `label` | String | BB | Tên hiển thị |
| `sourceHash` | String | BB; DN cùng `userId` | Băm nội dung nguồn, tránh bóc tách lại cùng tệp |
| `roleId`, `levelId` | ObjectId | TC → roles, levels | Vị trí, cấp độ suy ra từ JD |
| `requirements` | [JobRequirement] | BB | Danh sách yêu cầu (bảng dưới) |
| `responsibilities` | String[] | BB | Trách nhiệm công việc |
| `extractionMode` | Enum | BB | `AI` hoặc `LEXICAL` (dự phòng không dùng AI) |
| `status` | Enum | BB | `ACTIVE` |

Tài liệu nhúng **JobRequirement**: `id` (mã yêu cầu trong JD), `rawLabel` (câu gốc), `skillIds` (TC → skillnodes), `necessity` (`MUST` bắt buộc / `NICE` nên có / `PLUS` điểm cộng), `minYears`, `weight`, `category`.

### `candidateprofiles`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `userId` | ObjectId | BB, TC → users | Chủ hồ sơ |
| `label`, `sourceHash` | String | BB; DN (`userId`, `sourceHash`) | Như JD |
| `totalYears` | Number | | Tổng số năm kinh nghiệm |
| `skills` | [CandidateSkill] | BB | Kỹ năng: `skillId`, mức bằng chứng `EXPLICIT`/`INFERRED`, nguồn (mục kỹ năng, kinh nghiệm, dự án…), số năm dùng, năm dùng gần nhất |
| `experiences`, `projects`, `educations`, `certifications` | [ ] | BB | Kinh nghiệm (giữ gạch đầu dòng), dự án, học vấn, chứng chỉ; mỗi mục kèm `skillIds` |
| `cvQuality` | { score, findings } | BB | Điểm chất lượng CV và lỗi theo 11 luật |
| `status` | Enum | BB | `ACTIVE` |

### `fitassessments`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `userId` | ObjectId | BB, TC → users | Chủ kết quả |
| `jobProfileId` | ObjectId | BB, TC → jobrequirementprofiles | JD được đối chiếu |
| `candidateProfileId` | ObjectId | BB, TC → candidateprofiles | CV được đối chiếu |
| `fitPolicyVersion` | Number | BB, TC → fitpolicies.version | Chính sách chấm đã dùng |
| `inputsHash` | String | BB; DN cùng `userId` | Băm đầu vào: cùng JD, CV, chính sách và bộ máy thì dùng lại kết quả |
| `score`, `band` | Number, Enum | BB | Điểm 0–100 và mức `STRONG`/`MODERATE`/`STRETCH`/`MISMATCH` |
| `breakdown` | [FitBreakdownItem] | BB | Kết quả từng yêu cầu: đạt / một phần / thiếu…, khớp theo cách nào, đóng góp điểm |
| `gapActions` | [GapAction] | BB | Gợi ý xử lý lỗ hổng: làm nổi, đổi tên, định lượng, xác nhận, học thêm |
| `confirmations` | [ ] | BB | Câu trả lời "có / không có" của ứng viên cho yêu cầu cần xác nhận |
| `recommendedMode` | Enum | BB | Chế độ luyện gợi ý `TARGET`/`CALIBRATED`/`GAP_FOCUSED` |
| `tailoredCv` | TailoredCv | | Bản CV theo JD; `pending` là đề xuất chờ Giữ/Bỏ, chỉ phần đã giữ mới tính điểm |
| `previousAssessmentId` | ObjectId | TC → fitassessments | Lần đối chiếu trước |
| `engineVersion` | String | BB | Phiên bản bộ máy chấm |

### `fitpolicies`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `version` | Number | BB, DN | Số phiên bản |
| `status` | Enum | BB | `DRAFT` / `PUBLISHED` / `ARCHIVED`; tại một thời điểm chỉ một bản `PUBLISHED` |
| `groupWeights`, `necessityDefaultWeight`, `matchStrength`, `recencyFactor`, `evidenceFactor`, `seniorityFactor` | Object | BB | Các trọng số và hệ số của công thức chấm |
| `bands` | Object | BB | Ngưỡng điểm của từng mức |
| `enabledCvRules` | String[] | BB | Luật kiểm chất lượng CV đang bật |
| `publishedAt` | Date | | Thời điểm phát hành |

### `questionbankitems`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `code` | String | BB, DN | Mã câu hỏi |
| `content`, `modelAnswer` | { en, vi } | BB | Nội dung, đáp án mẫu song ngữ |
| `roleIds`, `levelIds`, `technologyIds`, `skillIds` | ObjectId[] | BB, TC | Phạm vi áp dụng, dùng để lọc theo JD |
| `difficulty` | 1–5 | BB | Độ khó |
| `type` | Enum | BB | Lý thuyết, thực hành, dự án, tình huống, thiết kế hệ thống, gỡ lỗi… |
| `expectedKeyPoints` | [ExpectedKeyPoint] | BB, ≥ 1 | Ý chính: nhãn, trọng số, bắt buộc hay không, từ đồng nghĩa, ngộ nhận thường gặp, kỹ năng |
| `followUps` | [QuestionFollowUp] | BB | Câu nối tiếp: hỏi khi độ phủ dưới ngưỡng, mục đích lấp lỗ hổng / đào sâu, ý chính nhắm tới |
| `source` | Enum | BB | `CURATED` (biên soạn) / `AI_DRAFT` (AI soạn nháp) |
| `status` | Enum | BB | `DRAFT` / `IN_REVIEW` / `PUBLISHED` / `RETIRED` (Hình H3.14) |
| `reviewedBy`, `reviewedAt` | ObjectId, Date | TC → users | Người và thời điểm duyệt |
| `version` | Number | BB | Phiên bản nội dung |

### `interviewsessions`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `userId` | ObjectId | BB, TC → users | Ứng viên |
| `status` | Enum | BB | Trạng thái buổi (Hình H3.10) |
| `version` | Number | BB | Phiên bản cho khoá lạc quan: mọi cập nhật kèm điều kiện `{status, version}` |
| `failedStage` | Enum | | `GENERATION` / `EVALUATION` khi `status = FAILED` |
| `abandonReason`, `endedEarly` | Enum, Boolean | | Lý do bỏ dở (người dùng / quá 24 giờ); buổi kết thúc sớm không vào thống kê |
| `setupData` | Object | BB | Thiết lập: ngôn ngữ, chế độ luyện, `fitAssessmentId` (TC → fitassessments), kỹ năng trọng tâm, bản chụp JD |
| `conversation` | ConversationState | | Trạng thái hội thoại theo lượt |
| `overallScore`, `dimensions`, `learningPath` | Number, [ ], [ ] | | Điểm tổng, điểm 5 tiêu chí, lộ trình học (có khi `COMPLETED`) |
| `provisionalEvaluation` | Object | | Điểm tạm khi chấm lỗi |

### `interviewquestions`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `sessionId` | ObjectId | BB, TC → interviewsessions | Buổi chứa câu |
| `order` | Number | BB; DN cùng `sessionId` | Thứ tự trong buổi |
| `kind`, `phase` | Enum | | Câu chính / nối tiếp / câu kết; giai đoạn buổi |
| `content` | { en, vi } | BB | Nội dung câu hỏi |
| `bankItemId` | ObjectId | TC → questionbankitems | Câu gốc trong ngân hàng (trống nếu AI soạn riêng) |
| `parentQuestionId` | ObjectId | TC → interviewquestions | Câu chính của câu nối tiếp |
| `expectedKeyPoints` | [ ] | BB | Bản chụp ý chính tại lúc hỏi |
| `candidateAnswer`, `answerInputMode` | String, Enum | | Câu trả lời và cách nhập (gõ / giọng nói / cả hai) |
| `localCoverage` | Number | | Độ phủ ý chính tính ngay (không tốn token) |
| `clarifications` | [Clarification] | | Các lần hỏi lại / nhắc lại câu hỏi |
| `score`, `feedback` | Number, { en, vi } | | Điểm và nhận xét sau khi chấm |

### `interviewevaluationresults`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `sessionId` | ObjectId | BB, TC → interviewsessions | Buổi được chấm |
| `submissionVersion` | Number | BB; DN cùng `sessionId` | Lần nộp được chấm |
| `operationId` | ObjectId | BB, DN, TC → operationrecords | Thao tác tạo kết quả |
| `evaluations` | [ ] | BB | Điểm, nhận xét từng câu (`questionId` TC → interviewquestions) |
| `overallScore`, `dimensions`, `learningPath` | | BB | Kết quả tổng hợp |

### `operationrecords`

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `actorId` | ObjectId | BB, TC → users | Người gửi yêu cầu |
| `route`, `action` | String, Enum | BB | Đường dẫn API và loại thao tác (soạn câu hỏi, trả lời lượt, hỏi lại, bỏ buổi…) |
| `targetId` | ObjectId | BB, TC → interviewsessions | Buổi bị tác động |
| `idempotencyKeyHash` | String | BB; DN (`actorId`, `route`, khoá) | Băm header `Idempotency-Key` |
| `requestFingerprint` | String | BB | Băm thân yêu cầu: cùng khoá khác thân → từ chối |
| `status` | Enum | BB | `PENDING` / `PROCESSING` / `SUCCEEDED` / `FAILED` |
| `attempts`, `nextAttemptAt`, `leaseExpiresAt` | | | Thử lại có lùi thời gian, khoá xử lý có hạn |

### `interviewquotas` (khuôn chung với `intakequotas`, `sttquotas`)

| Trường | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `userId` | ObjectId (code lưu String) | BB, TC → users | Người dùng |
| `quotaDate` | String | BB; DN cùng `userId` | Ngày tính hạn mức, theo `timezone` |
| `used` | Number | BB | Số lượt đã dùng trong ngày |
| `reservations` | [QuotaReservation] | | Lượt giữ chỗ: `key`, `status` `RESERVED` → `COMMITTED` hoặc `REFUNDED` |

## Chênh lệch thiết kế ↔ mã nguồn (đã xử lý trong hình)

| # | Trong code | Trong hình | Lý do |
|---|---|---|---|
| E-01 | `users.role` có `INTERVIEWER`, `users.status` có `INACTIVE` | Không vẽ | Đã loại khỏi phạm vi nghiệp vụ (mục 2 của danh sách sơ đồ) |
| E-02 | `interviewsessions.userId`, `*quotas.userId` kiểu String | Vẽ là ObjectId tham chiếu `users` | Mức logic; giá trị thật vẫn là id người dùng |
| E-03 | `status` của JD/CV có `ARCHIVED` | Chỉ `ACTIVE` | Không thao tác nào dùng (GAP-04) |
| E-04 | `questionbankitems.status` có `IN_REVIEW` nhưng không thao tác nào chuyển vào | Giữ trong enum | Thiết kế nghiệp vụ (GAP-01, Hình H3.14) |
| E-05 | `setupData.strategy = STANDARD`, bài nộp kiểu bài thi 5 câu | Không vẽ trường `strategy` | Luồng cũ đã loại; bài nộp vẫn được dùng cho lượt cuối của luồng hội thoại |
| E-06 | Nhiều trường phụ: hồ sơ cá nhân (avatar, GitHub…), thống kê câu hỏi, phiên bản prompt, mốc dọn dữ liệu (`contentPurgeAt`…), `interviewInsights` | Không vẽ | Giữ ERD đọc được; liệt kê đủ ở `docs/architecture/data_model.md` |

## Kết quả kiểm tra

| Mục | Kiểm | Kết quả |
|---|---|---|
| E1 Đúng nguồn | Tên trường, enum, chỉ mục duy nhất đối chiếu `src/models` | Đạt; sửa 1 lỗi khi kiểm (`refreshtokens.expiresAt` không phải chỉ mục TTL) |
| E2 Ký pháp | Crow's foot hai đầu, phân biệt nhúng / tham chiếu, chú giải trong mỗi hình | Đạt |
| E3 Nhất quán | Trạng thái khớp H3.10–H3.16b; tác nhân khớp use case; tên nhóm khớp H3.41 | Đạt |
| E4 Đọc được | Không đường cắt nhau; hình rộng ≤ 1490 px (trừ H3.41, đặt trang ngang) | Đạt; tách H3.44, H3.47 thành a/b |

Điểm tự chấm: 92/100 (Nghiệp vụ 24/25 · Ký pháp 18/20: quan hệ tới tài liệu nhúng dùng crow's foot nét đứt là quy ước riêng, đã chú giải · Logic 19/20 · Nhất quán 14/15 · Khả năng đọc 13/15: H3.41 cần trang ngang, H3.46 cao gần một trang · Tái tạo 4/5).

## Việc chủ dự án cần xác nhận

1. E-02: có muốn đổi `userId` của buổi phỏng vấn và hạn mức sang ObjectId trong code cho khớp thiết kế không (cần chuyển dữ liệu cũ)?
2. H3.41 đặt ở trang ngang, hay chấp nhận chữ nhỏ hơn trên trang dọc?
3. Đánh số trong báo cáo: giữ H3.44a/b, H3.47a/b, hay đánh số liên tiếp (số hình chương 3 tăng thêm 2)?
