# Tự review logic nghiệp vụ các sơ đồ (23/12/2026)

**File này để làm gì:** ghi lại lần tự kiểm tra lại các sơ đồ use case (H3.2–H3.9), trạng thái (H3.10–H3.16) và ERD (H3.41–H3.47b). Lần này chỉ xét **logic nghiệp vụ**: sơ đồ có nói đúng việc hệ thống cần làm và đang làm không. Đường nối, bố cục không tính. Mỗi lỗi đều ghi bằng chứng trong code, kèm cách sửa đề xuất. **Chưa sửa sơ đồ nào**, chờ chủ dự án duyệt danh sách này.

Cách kiểm: đọc lại từng hình, rồi đối chiếu từng chuyển trạng thái / use case với route, service và hằng số trong `backend/src`. Theo chính sách đã chốt, sơ đồ vẽ theo **nghiệp vụ đúng**. Code chỉ để đối chiếu: chỗ code thiếu thì ghi vào bảng GAP (mục 7 của `danh-sach-so-do-bao-cao-datn.md`), không sửa sơ đồ theo code. Nhưng nếu **sơ đồ mô tả sai cơ chế** mà code làm đúng, thì đó là lỗi của sơ đồ.

## 1. Kết luận và điểm chấm lại

Điểm tự chấm trước đây (use case 95, trạng thái 93, ERD 92) **quá cao**. Lý do: các lần trước chủ yếu kiểm ký pháp và hình học, chưa đối chiếu từng chuyển trạng thái với code.

| Nhóm | Nghiệp vụ /25 | Ký pháp /20 | Logic /20 | Nhất quán /15 | Đọc /15 | Tái tạo /5 | **Tổng** | Trước đây |
|---|---|---|---|---|---|---|---|---|
| Use case H3.2–H3.9 | 19 | 18 | 16 | 11 | 14 | 5 | **83** | 95 |
| Trạng thái H3.10–H3.16 | 16 | 16 | 15 | 12 | 13 | 5 | **77** | 93 |
| ERD H3.41–H3.47b | 23 | 18 | 18 | 13 | 13 | 4 | **≈ 88** (tạm) | 92 |

Theo thang của skill, dưới 90 điểm thì phải sửa rồi chấm lại. Có lỗi nghiêm trọng thì không bàn giao dù tổng điểm cao. Hiện có 7 lỗi nghiêm trọng (S1–S4 ở mục 2, S5–S7 ở mục 6), nên **chưa nhóm nào đạt để đưa vào báo cáo**.

ERD chỉ được kiểm theo mẫu trong lượt này: các quan hệ bài nộp ↔ kết quả chấm, các collection bị loại, các trường ngoài phạm vi E-01..E-06. Chưa rà lại từng trường. Điểm 88 vì thế là ước lượng. (Cập nhật: lúc làm video đã rà hết từng trường, xem mục 6. Lỗi tìm thêm trên hình ERD chỉ là thiếu trường hoặc sai lực lượng quan hệ, không có lỗi nghiệp vụ nghiêm trọng, nên giữ khoảng 88.)

## 2. Lỗi nghiêm trọng (sai nghiệp vụ hoặc mâu thuẫn giữa các hình)

| Mã | Hình | Sơ đồ đang nói | Thực tế (bằng chứng) | Sửa đề xuất |
|---|---|---|---|---|
| S1 | H3.6b | Ứng viên trả lời, hỏi lại, nói, gọi video, kết thúc sớm. **Không có "Bỏ qua câu hỏi"** | Phòng phỏng vấn có nút bỏ qua (`AnswerComposer`, `ConversationService`); câu bỏ qua bị ép 0 điểm khi chấm (`output-validation.ts`). H3.11 lại có trạng thái "Đã bỏ qua", nên hai hình mâu thuẫn nhau | Thêm UC "Bỏ qua câu hỏi" «extend» "Trả lời câu hỏi theo lượt", điều kiện "không trả lời được" |
| S2 | H3.16 | Khung đề phỏng vấn và chính sách chấm độ phù hợp **dùng chung một vòng đời**: "phiên bản khác được phát hành" thì bản cũ sang lưu trữ | Hai vòng đời khác nhau. **Chính sách**: chỉ một bản dùng chung toàn hệ thống; phát hành bản mới thì bản đang dùng tự sang `ARCHIVED`; chỉ sửa được khi `DRAFT` (`admin-fit-policy.controller`). **Khung đề**: mỗi cặp vị trí + cấp độ một bản (`findOne({roleId, levelId, status:'PUBLISHED'})`), và code **không chặn gì**: sửa được bản đã phát hành, phát hành không lưu trữ bản cũ, bản `ARCHIVED` phát hành lại được (`InterviewBlueprintService`) | Tách hai hình: H3.16a chính sách, H3.16b khung đề có điều kiện "[cùng vị trí và cấp độ]". Thêm **GAP-08**: khung đề thiếu chặn trạng thái. **Đã sửa 23/12/2026** (sơ đồ + tài liệu, không đụng code): tách thành H3.16a chính sách chấm (luôn đúng một bản áp dụng, không lưu trữ tay, huỷ bản nháp thì xoá) và H3.16b khung đề (tối đa một khung mỗi vị trí + cấp độ, phát hành thì lưu trữ khung cũ cùng cặp, lưu trữ tay thì quay về cấu trúc mặc định). Danh sách sơ đồ thêm GAP-08 (khung đề) và GAP-09 (chính sách: chưa có huỷ bản nháp, phát hành không trong giao dịch, bản lưu trữ phát hành lại được, bản nháp mới chép bản số lớn nhất). Video H3.16 thay bằng H3.16a, H3.16b; video H3.08 sửa mã lỗi |
| S3 | H3.10 | `GENERATING → FAILED` với nhãn "**AI lỗi** [hết lượt thử]" | Câu hỏi lấy **từ ngân hàng trước**; AI chỉ là lớp dự phòng cuối (`InterviewOperationProcessor` dòng 165–168, `selectForSession`). Đây là điểm cốt lõi của kiến trúc "ưu tiên ngân hàng, ít token". Điều kiện cũng sai: lỗi **không thử lại được** sang `FAILED` ngay ở lần đầu; chỉ lỗi tạm thời mới thử lại tối đa 3 lần (`handleProviderFailure`, `maxAttempts = 3`). Nhánh chấm điểm (`EVALUATING → FAILED`) cũng có điều kiện sai giống vậy | Đổi nhãn thành "soạn câu thất bại [lỗi không thử lại được hoặc hết 3 lần thử] / hoàn hạn mức"; nhánh chấm điểm sửa tương tự. Bảng mô tả `GENERATING` đổi thành "chọn câu từ ngân hàng; AI chỉ dùng khi ngân hàng thiếu câu". **Đã sửa 23/12/2026** (chỉ sơ đồ + README, không đụng code): nhãn hai nhánh thất bại đổi như đề xuất; thêm chuyển nội bộ "lỗi tạm thời [chưa đủ 3 lần thử] / thử lại sau" trong ô `GENERATING` và `EVALUATING`; bảng trạng thái, bảng chuyển và thuyết minh nêu ngân hàng trước, AI dự phòng. Video H3.10 cần làm lại |
| S4 | H3.13 | Mọi đề xuất bắt đầu từ "**AI đề xuất câu**", rồi qua nút chọn: đạt kiểm tra hay không, cả hai nhánh đều về "Chờ duyệt" | Đề xuất do **hệ thống tạo từ các lỗ hổng của Fit, 0 token**: mỗi yêu cầu JD còn thiếu (trừ loại `LEARN`) cho một đề xuất, nội dung mặc định là **câu mẫu** (`TailoredCvService.buildInserts`, `templateRewrite`). Chữ của AI chỉ thay câu mẫu khi ứng viên bấm "Gợi ý sửa từng mục" / "Gợi ý sửa tất cả", và phải qua `RewriteGuard`. Đề xuất loại `CONFIRM` không có chữ: ứng viên phải xác nhận kỹ năng trước. Ngoài ra, nút chọn mà cả hai nhánh cùng tới một trạng thái là ký pháp thừa (khác nhau chỉ ở hành động) | Trạng thái đầu: "hệ thống tạo đề xuất từ lỗ hổng [không phải LEARN] / điền câu mẫu". Chuyển nội bộ trong "Chờ duyệt": "yêu cầu gợi ý AI [đạt kiểm tra] / thay bằng câu AI". Bỏ nút chọn. Thêm ghi chú cho đề xuất `CONFIRM` |

## 3. Lỗi trung bình (thiếu nghiệp vụ hoặc mô tả chưa chính xác)

| Mã | Hình | Vấn đề | Bằng chứng | Sửa đề xuất |
|---|---|---|---|---|
| M1 | H3.3, H3.4 | Không có **rút lại đồng ý xử lý CV**. Đây là quyền của chủ thể dữ liệu [[CẦN KIỂM: điều khoản cụ thể trong Nghị định 13/2023/NĐ-CP và Luật Bảo vệ dữ liệu cá nhân 2025]] | Code có rút (`ProfileService.setCvConsent(false)`), nhưng chỉ xoá mốc `cvConsentAt`; CV đã lưu vẫn còn | Thêm UC "Rút lại đồng ý xử lý CV" ở H3.3. Thêm **GAP-09**: rút đồng ý chưa xử lý các CV đã lưu (theo nghiệp vụ phải xoá hoặc ngừng xử lý) |
| M2 | H3.3 | "Đăng nhập bằng Google" chỉ là phần mở rộng của Đăng nhập | Lần đầu đăng nhập Google **tự tạo tài khoản ứng viên**, và **gộp vào tài khoản cũ cùng email** (`google-login.ts`) | Cho "Đăng nhập bằng Google" mở rộng cả "Đăng ký" lẫn "Đăng nhập", hoặc ghi rõ trong đặc tả UC |
| M3 | H3.14 | Thiếu điều kiện "người duyệt khác người soạn". Thiếu luật "sửa câu đã phát hành = ngừng dùng + tạo bản mới" ngay trên hình (mới chỉ có trong thuyết minh) | GAP-01 đã nêu "người soạn và người duyệt nên là hai người", nhưng hình không có điều kiện này. Code phát hành từ mọi trạng thái trừ `RETIRED`, gán `reviewedBy = người bấm` (`QuestionBankAdminService`) | Thêm điều kiện "[người duyệt ≠ người soạn]" vào chuyển Phát hành. Thêm chuyển "Tạo bản sửa đổi" từ Đã phát hành sang một Bản nháp mới |
| M4 | H3.8, H3.15 | Kỹ năng chỉ có hai nguồn: nạp sẵn và tự đề xuất. Quản trị viên **không tạo tay** được | `SkillNodeService` không có hàm tạo. Về nghiệp vụ, khi có công nghệ mới thì người quản trị phải thêm được ngay, không chờ tác vụ định kỳ | Thêm chuyển "(bắt đầu) → Đang dùng: quản trị viên tạo kỹ năng" ở H3.15 và UC tương ứng ở H3.8. Thêm **GAP-10** |
| M5 | H3.11 | Trong hình, điều kiện chỉ ghi "≤ 2 lần/câu" và "[lần đầu]", **thiếu giới hạn theo buổi** (6 và 3; bảng có ghi, hình thì không). "Đã bỏ qua: **entry / ghi 0 điểm**" sai thời điểm | `MAX_CLARIFICATIONS` 2/câu, 6/buổi; `MAX_REDIRECTS` 1/câu, 3/buổi (`constants.ts`). Điểm 0 được gán **lúc chấm cuối buổi** (`output-validation.ts`), không phải lúc bỏ qua | Thêm "≤ 6/buổi", "≤ 3/buổi" vào nhãn. Bỏ dòng entry, ghi "khi chấm: 0 điểm" ở chuyển Chờ chấm → Đã chấm |
| M6 | H3.8 | Không có "Bật / tắt máy chủ người phỏng vấn ảo" | Có trang `/admin/avatar-server`, route `admin-avatar-server.route.ts` | Chọn một trong hai: thêm UC vào H3.8 (nghiệp vụ vận hành), **hoặc** ghi rõ lý do loại (thao tác hạ tầng, không phải nghiệp vụ nội dung). Cần chủ dự án chọn |
| M7 | H3.9 (thuyết minh) | Nói thống kê "chi phí gọi AI, tỉ lệ hoàn thành" | `AdminMetricsService` trả **số token** (không quy ra tiền) và **số buổi theo trạng thái**; **thiếu `ABANDONED`** | Thuyết minh ghi đúng "số token" và "số buổi theo trạng thái". Thêm **GAP-11**: thống kê chưa đếm buổi bỏ dở, chưa có tỉ lệ hoàn thành |
| M8 | H3.12 | Biểu đồ trạng thái cho JD/CV, nhưng chỉ có **một** trạng thái lưu thật (`ACTIVE`). "Đang xử lý" và "Không xử lý được" xảy ra trong một yêu cầu HTTP, không được lưu | Model chỉ dùng `ACTIVE` (GAP-04); kiểm tra và bóc tách chạy đồng bộ trong `DocumentExtractionService` | Đổi H3.12 thành **biểu đồ hoạt động** "Xử lý tài liệu tải lên" (kiểm chữ ký tệp → kiểm chất lượng → tra bộ đệm theo `sourceHash` → bóc tách AI → kiểm sau bóc tách → lưu / từ chối + hoàn hạn mức). Đúng loại sơ đồ hơn |
| M9 | Phạm vi, ERD E-01 | `users.role` còn `INTERVIEWER`, quyền giống hệt ứng viên | Không màn hình hay luồng nào dùng riêng | Đề xuất gỡ khỏi code (việc riêng, không thuộc sơ đồ). ERD giữ cách ghi E-01 hiện tại |

## 4. Lỗi nhỏ

| Mã | Hình | Vấn đề | Sửa đề xuất |
|---|---|---|---|
| L1 | H3.10 | "[< 3 lần/ngày]": thực tế là 3 lần trong 24 giờ gần nhất, tính cho **từng buổi** (`MAX_EVALUATION_RETRIES_PER_DAY`) | "[< 3 lần / 24 giờ cho buổi này]" |
| L2 | H3.10 | "Lỗi chấm điểm" không có đường ra, với lý do "luôn chấm lại được". Nhưng sau 30 ngày nội dung bị xoá (`contentPurgeAt`), lúc đó không còn gì để chấm lại | Thêm ghi chú: hết hạn lưu nội dung thì không chấm lại được (khi bật xoá thật, GAP-03) |
| L3 | H3.7 | Không thấy "Xem tiến bộ theo chủ đề" (`GET /:id/topic-progress`) | Gộp vào thuyết minh UC "Xem thống kê tiến bộ", không cần thêm UC |
| L4 | ERD E-05 | README ERD ghi "luồng cũ đã loại", nhưng API vẫn **mặc định** `strategy = STANDARD` (`interview.validator.ts` dòng 20, 53); chỉ client luôn gửi `ADAPTIVE` | Ghi thêm vào E-05, hoặc đổi mặc định API thành `ADAPTIVE` (việc code riêng) |

## 5. Phần đã kiểm và đúng

- H3.10: các chuyển chính (tạo → soạn → phỏng vấn → chấm → hoàn thành), kết thúc sớm cần ≥ 2 câu chính (`MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION`), tự bỏ dở sau 24 giờ không hoạt động (`INTERVIEW_INACTIVITY_HOURS`), không bỏ được khi đang soạn / đang chấm (`InterviewAbandonmentService`), bỏ dở không hoàn hạn mức.
- H3.11: câu đang hỏi dở khi kết thúc sớm không được chấm; câu kết không chấm.
- H3.14: phát hành cần tổng trọng số ý chính = 1.
- H3.15: chỉ duyệt được kỹ năng đang chờ duyệt.
- H3.5, H3.7: đánh giá độ phù hợp và lộ trình học đều 0 token (không gắn Dịch vụ AI).
- H3.9 / GAP-06: phân quyền quản trị viên chưa có trong code, đã ghi GAP đúng.
- ERD: bài nộp và kết quả chấm duy nhất theo (`sessionId`, `submissionVersion`); sáu collection kỹ thuật bị loại có lý do.

## 6. Bổ sung khi làm video thuyết minh (23/12/2026)

Lúc viết kịch bản video (`video/kich-ban/`), từng bước được đối chiếu với code theo số dòng, nên tìm thêm các lỗi dưới đây. ERD giờ đã rà hết từng trường của 9 hình (trước đó chỉ kiểm theo mẫu). Cột "Phía" cho biết cần sửa sơ đồ, sửa code hay cả hai.

| Mã | Hình | Phía | Vấn đề | Bằng chứng | Sửa đề xuất |
|---|---|---|---|---|---|
| S5 | H3.12 | Sơ đồ | Mũi tên sang "Không xử lý được" ghi cả "AI lỗi" | AI lỗi **không** làm từ chối tài liệu: dùng lại bản cũ trong bộ đệm hoặc bóc tách LEXICAL rồi lưu `ACTIVE` (`DocumentExtractionService` dòng 205–220) | Bỏ "AI lỗi" khỏi nhãn; thêm ghi chú "AI lỗi → bóc tách từ vựng, báo độ chính xác giảm" |
| S6 | H3.15 | Code | Hình có Từ chối, Ngừng dùng, Dùng lại kỹ năng | Không API nào làm ba việc này; validator sửa kỹ năng là `strict`, không có `status` (`skill-node.validator.ts` dòng 33–44). Chú thích trong `.puml` "update cho đổi status" là sai | Thêm **GAP-12**. Sửa chú thích trong `.puml` |
| S7 | H3.43 | **Code** | Cây kỹ năng có thể bị tạo vòng | API sửa kỹ năng nhận `parentId` bất kỳ, không kiểm tồn tại / tự trỏ / vòng (`SkillNodeService.updateSkillNode`). `FitAssessmentService.buildContext` dòng 156–161 đi ngược lên cha bằng `while (cursor)` **không giới hạn**: đặt một kỹ năng làm cha của chính nó là vòng lặp vô hạn, **treo máy chủ** khi chấm độ phù hợp. Chỗ khác (`skill-text-verification.ts`) có chặn 20 bước | Code: chặn vòng khi sửa + giới hạn bước ở `buildContext`. Sơ đồ không đổi. **Đã sửa 23/12/2026** trên nhánh `bugfix/SKILL-1-chan-vong-cay-ky-nang`, chờ duyệt (nhật ký mục SKILL-1) |
| M10 | H3.42 | Cả hai | `AuditLog.resourceType` vẽ bắt buộc | Code `required: false`; enum không có FitPolicy, và sửa / phát hành chính sách chấm **không ghi nhật ký** (`admin-fit-policy.controller`). Thuyết minh "mọi thao tác quản trị đều được ghi" là sai. `targetType` còn giá trị `SYSTEM_PROMPT` của trang đã gỡ (PROMPT-1) | Bỏ dấu bắt buộc; ghi nhật ký cho chính sách chấm hoặc sửa thuyết minh; dọn `SYSTEM_PROMPT` |
| M11 | H3.43 | Code | Quan hệ "liên quan" `relatedIds` phải đối xứng (`FitEngine` giả định vậy) | Seed ghi hai chiều (`skill-node.seed.ts` dòng 371–378), nhưng API sửa chỉ ghi một phía: CV có React được tính gần đúng cho JD cần Vue, chiều ngược lại thì không | Ghi cả hai phía khi sửa (thêm và gỡ) |
| M12 | H3.44a, H3.44b, H3.47b | Sơ đồ | Thiếu / sai dấu một số trường | Thiếu `requirements[].category` (bắt buộc, quyết định cách chấm), `skills[].strength`, `mentions`; thiếu duy nhất ghép (`userId`, `sourceHash`); `tailoredCv.pending` vẽ bắt buộc nhưng có thể trống; `tailoredCv` thiếu thành tích, học vấn, chứng chỉ, ngoại ngữ; `SttQuota` thiếu `timezone` | Bổ sung vào hình và bảng mô tả |
| M13 | H3.45 | Cả hai | Khung buổi có `probeBudget` | Không logic nào đọc; giới hạn câu nối tiếp do AI là hằng `MAX_AI_PROBES = 2` (`TurnDecider` dòng 102). Quản trị viên sửa trường này không có tác dụng | Cho `TurnDecider` đọc từ khung, hoặc bỏ trường khỏi hình và form |
| M14 | H3.47a | Sơ đồ | Thao tác 1 – n sự kiện outbox, 1 – n dòng sổ cái | Mỗi thao tác sinh câu / nộp bài tạo đúng một sự kiện và một dòng sổ cái, lỗi thì cập nhật lại chính dòng đó; các thao tác khác không tạo | Đổi thành 1 – 0..1 |
| L5 | H3.6a | Code | — | `POST /interviews/generate-from-jd` không giao diện nào gọi (`onSubmitJd` export nhưng không dùng) | Gỡ endpoint (việc code riêng) |
| L6 | H3.44a | Code | — | `candidateprofiles` có chỉ mục tự huỷ theo `rawTextTtlAt`. Chỉ mục tự huỷ xoá **cả tài liệu**; hiện trường luôn `null` nên vô hại, nhưng nếu bật lưu văn bản thô 24 giờ như `redesign-hybrid-ai-architecture.md` ghi thì cả hồ sơ CV bị xoá | Gỡ chỉ mục, hoặc tách văn bản thô sang collection riêng nếu cần |
| L7 | H3.45 | Sơ đồ | Câu nối tiếp → câu hỏi khác (`questionRef`); `version` của câu hỏi | `questionRef` luôn `null`, không ai đọc. `version` luôn 1 (câu đã phát hành không sửa được; câu thay thế không trỏ về câu cũ) | Bỏ đường nối hoặc ghi "chưa dùng"; bỏ `version` hoặc nối bản thay thế về bản cũ. README ERD mục H3.45 đang tả `questionRef` như có dùng |
| L8 | H3.47b | Code | — | Tài liệu hạn mức ngày (`interviewquotas`, `intakequotas`, `sttquotas`) không có hạn tự xoá: mỗi người dùng tích một tài liệu mỗi ngày. **Đính chính 23/12/2026:** bản trước còn ghi "`OperationRecord.expiresAt` không nơi nào gán"; nhận định đó SAI (lệnh grep bị cắt bởi `head`). Mọi đường kết thúc thao tác đều gán +7 ngày: `turn-store.ts` dòng 128, 220; `InterviewAbandonmentService.ts:152`; `InterviewOperationProcessor.ts` dòng 595, 743 | Đưa vào việc dọn dữ liệu (GAP-03) |

Chi tiết nhỏ khác ghi trong video, chưa đánh mã:

- H3.16 / H3.44b: phát hành chính sách chấm ghi hai lần không trong giao dịch; không có thao tác lưu trữ hay huỷ bản nháp chính sách. Khung buổi phỏng vấn nhận `status` ngay khi tạo / sửa (một phần của GAP-08).
- H3.4 / H3.12: xoá JD / CV chạy hai lệnh xoá bằng `Promise.all`, không trong giao dịch.
- H3.41: chú thích "mọi đường nối là tham chiếu ObjectId" chưa đúng với `setupData.fitAssessmentId` (chuỗi, kể cả trên nhánh DATA-1); nên thêm đường kỹ năng → hồ sơ CV. README ERD ghi sáu collection kỹ thuật không tham chiếu nghiệp vụ, nhưng `evaluationcaches` có `userId` và `aisettings` có `updatedBy`.
- E-02 nên ghi thêm: `setupData.fitAssessmentId`, `setupData.focusSkillIds`, `conversation.currentQuestionId`, `conversation.usedBankItemIds` lưu chuỗi.

## 7. Việc cần chủ dự án quyết định trước khi sửa

1. Đồng ý danh sách S1–S7, M1–M14, L1–L8 không? Có mục nào chủ dự án thấy **nghiệp vụ thực tế khác** với đề xuất?
2. M6: máy chủ người phỏng vấn ảo vào H3.8 hay loại khỏi use case?
3. M1, M4: rút đồng ý và tạo kỹ năng tay chỉ thêm vào sơ đồ + GAP, hay sửa cả code?
4. Thứ tự sửa: theo quy tắc sửa từng vấn đề một, đề xuất làm ~~S3~~, ~~S2~~ (xong) → S4 → S1 → S5, sau đó tới nhóm M.
5. S7 là lỗi code có thể treo máy chủ, không phải lỗi sơ đồ: sửa riêng (nhánh `bugfix/...`) trước đợt sửa sơ đồ được không?
6. M10, M11, M13, L5–L8 cần sửa code: làm trong đợt này hay ghi GAP để sau?
