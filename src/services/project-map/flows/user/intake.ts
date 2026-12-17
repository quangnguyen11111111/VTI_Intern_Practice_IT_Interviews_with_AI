// Tác dụng: Luồng "Tải & bóc tách JD / CV" trên sơ đồ: giao diện bước 1–2 của /setup và /fit, nhận file, đọc file
//   trong worker cô lập, chặn file đổi đuôi / CV-JD xấu hoặc tải nhầm ô, bóc tách bằng AI (hoặc dự phòng không AI), chuẩn hoá kỹ năng, sửa / xoá.
import { FeatureFlowSpec } from '../../flow-types';
import { ai, apiClient, component, controller, group, hook, middleware, model, repository, route, service, util, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'intake',
  title: 'Tải & bóc tách JD / CV',
  group: 'USER',
  summary:
    'Bước 1–2 của trang /setup (Trải nghiệm phỏng vấn) và /fit (Đối chiếu CV & JD), dùng chung component: người dùng tải JD (mô tả công việc) và CV (PDF / DOCX, hoặc dán chữ). Server đọc chữ trong file, làm sạch, nhờ AI bóc tách thành dữ liệu có cấu trúc (yêu cầu của JD, kỹ năng / kinh nghiệm trong CV) rồi lưu lại. Người dùng xem và sửa kết quả trước khi tính độ phù hợp.',
  children: [
    group(
      'Giao diện',
      [
        component('Bước 1: tải JD', 'features/InterviewSetup/steps/Step1UploadJd.tsx', {
          symbols: ['Step1UploadJd'],
          does: 'Bước 1 của stepper: tải / dán JD hoặc chọn JD đã lưu; bóc tách xong thì hiện bảng yêu cầu để người dùng kiểm tra.',
          how: [
            'Chưa có JD: hiện ô kéo-thả (`DocumentDropzone`) với lựa chọn tải file, dán chữ hoặc chọn JD đã lưu.',
            'Có JD: báo số yêu cầu bóc tách được, cảnh báo chất lượng file (`ParseQualityBanner`), gợi ý phỏng vấn (`JdInsightsPanel`) và bảng sửa yêu cầu (`ExtractionReview`).',
            'Bấm xác nhận gọi `confirmJdRequirements` của `useFitFlow` để lưu chỉnh sửa và sang bước 2.'
          ]
        }),
        component('Bước 2: tải CV', 'features/InterviewSetup/steps/Step2UploadCv.tsx', {
          symbols: ['Step2UploadCv'],
          does: 'Bước 2: tải / dán CV hoặc chọn CV đã lưu; bóc tách xong thì hiện bảng kỹ năng để sửa, rồi bấm tính độ phù hợp (dùng chung cho /setup và /fit).',
          how: [
            'Nếu người dùng chưa bật "đồng ý xử lý CV" trong hồ sơ thì khoá nút gửi và giải thích lý do.',
            'Có CV: hiện cảnh báo chất lượng, gợi ý phỏng vấn từ CV (`CvInsightsPanel`) và bảng kỹ năng (`ExtractionReview`).',
            'Xác nhận gọi `confirmCvSkills` rồi `computeFitAssessment`; lỗi lưu / tính Fit hiện ngay tại bước này. Tính xong: /setup sang bước chọn chế độ, /fit mở báo cáo.'
          ]
        }),
        component('Ô kéo-thả file', 'features/Intake/DocumentDropzone.tsx', {
          symbols: ['DocumentDropzone'],
          does: 'Ô nhập tài liệu dùng chung cho JD và CV: kéo-thả / chọn file PDF, DOCX, dán chữ, hoặc chọn tài liệu đã lưu trước đó.',
          how: [
            'Chỉ nhận đuôi `.pdf`, `.docx` (thuộc tính `accept`).',
            'Gọi `onSubmitFile`, `onSubmitText` hoặc `onSelectSaved` tuỳ cách người dùng chọn; trong lúc chờ thì hiện trạng thái đang xử lý và khoá nút.'
          ]
        }),
        component('Cảnh báo file khó đọc', 'features/Intake/ParseQualityBanner.tsx', {
          symbols: ['ParseQualityBanner'],
          does: 'Nếu server báo file có vấn đề (nhiều cột, thiếu mục chuẩn…), hiện khung vàng với độ tin cậy % và danh sách cảnh báo.',
          note: 'Không có cảnh báo thì không hiện gì.'
        }),
        component('Xem / sửa kết quả bóc tách', 'features/Intake/ExtractionReview.tsx', {
          symbols: ['ExtractionReview'],
          does: 'Bảng cho người dùng sửa kết quả AI: với JD là danh sách yêu cầu (bắt buộc / nên có / cộng điểm), với CV là danh sách kỹ năng.',
          how: [
            '`kind = "JD"` → `JdRequirementsTable`; `kind = "CV"` → `CvSkillsTable`.',
            'Sửa xong được gửi lên server bằng API PATCH (nhánh "Sửa / xoá hồ sơ đã bóc tách").'
          ]
        }),
        component('Gợi ý phỏng vấn từ JD/CV', 'features/Intake/InterviewInsightsPanel.tsx', {
          symbols: ['JdInsightsPanel', 'CvInsightsPanel'],
          does: 'Hiện các "điểm cần chú ý khi phỏng vấn" mà AI rút ra từ JD (trọng tâm vị trí) và từ CV (điểm mạnh, chỗ cần hỏi sâu, số năm kinh nghiệm).',
          note: 'Dữ liệu này (`interviewInsights`) sau đó được dùng để cá nhân hoá câu hỏi phỏng vấn.'
        }),
        hook('State machine của stepper', 'features/InterviewSetup/useFitFlow.ts', {
          symbols: ['useFitFlow'],
          does: 'Bộ não của stepper /setup và /fit: giữ bước hiện tại (1 JD → 2 CV → 3 đã tính Fit), JD / CV đang chọn, danh sách đã lưu, và gọi các API tải / sửa / tính Fit.',
          how: [
            'Khi mở trang tải danh sách JD và CV đã lưu.',
            'Có `initialFitId` (từ `/setup?fit=<id>`): `fitApi.getById` rồi sang thẳng bước 3; không mở được thì về bước 1 kèm thông báo.',
            '`submitJdFile` / `submitJdText` → `intakeApi.createJobProfile`; `submitCvFile` / `submitCvText` → `intakeApi.createCandidateProfile`.',
            '`confirmJdRequirements` / `confirmCvSkills` → `intakeApi.update*` để lưu chỉnh sửa.',
            'Xác nhận kỹ năng CV → `computeFitAssessment` (POST /fit-assessments) rồi sang bước 3: /setup hiện bước chọn chế độ, /fit chuyển sang báo cáo /fit/:id.'
          ]
        })
      ],
      { does: 'Phần người dùng nhìn thấy: bước 1 (JD), bước 2 (CV), ô tải file, bảng sửa kết quả và hook điều khiển cả stepper.' }
    ),
    group(
      'Tải JD',
      [
        apiClient('Gửi file JD', 'services/api/intakeApi.ts', {
          symbols: ['createJobProfile'],
          does: 'Gửi JD lên POST /intake/jd: có file thì gửi multipart (trường `jdFile`), không có thì gửi JSON `{ text }`.',
          children: [
            route('intake.route.ts', '/intake', 'POST', '/jd', {
              does: 'Cửa vào tải JD. Thứ tự: đăng nhập → vai trò CANDIDATE / INTERVIEWER → hạn mức ngày → nhận file → kiểm chữ ký file → kiểm tra body → controller.',
              children: [
                middleware('Hạn mức tải JD/CV mỗi ngày', 'middlewares/intake-quota.middleware.ts', {
                  symbols: ['IntakeQuotaMiddleware'],
                  does: 'Mỗi người được tải tối đa `DAILY_INTAKE_QUOTA` (mặc định 10) JD + CV mỗi ngày; hết lượt → 429 `INTAKE_QUOTA_EXCEEDED`.',
                  how: [
                    'Giữ chỗ một lượt (`IntakeQuotaService.reserve`) trước khi nhận file, gắn header `X-Intake-Quota-*`.',
                    'Response 2xx → `commit` (trừ hẳn); lỗi hoặc client ngắt kết nối → `release` (trả lại lượt).',
                    'Đặt trước bước nhận file nên người hết lượt bị chặn ngay, không tốn công parse file / gọi AI.'
                  ],
                  note: 'Đếm riêng với hạn mức phỏng vấn (collection `IntakeQuota`). Tải lại đúng file cũ (trúng cache) vẫn tính một lượt.'
                }),
                middleware('Nhận file (multer, bộ nhớ)', 'middlewares/upload.middleware.ts', {
                  symbols: ['uploadMiddleware'],
                  does: 'Nhận file tải lên vào bộ nhớ RAM (không ghi ra đĩa), chỉ cho PDF / DOCX tối đa 5MB, một file.',
                  how: [
                    'Dùng multer memory storage, giới hạn 5MB, 1 file, ít trường form.',
                    'Đuôi file và mimetype phải khớp nhau (`.pdf` ↔ `application/pdf`, `.docx` ↔ Word); sai → 415 `UNSUPPORTED_FILE_TYPE`.',
                    'File nằm ở `req.file.buffer` cho controller đọc.'
                  ]
                }),
                middleware('Kiểm chữ ký file (magic bytes)', 'middlewares/upload.middleware.ts', {
                  symbols: ['verifyDocumentSignature', 'hasDocumentSignature'],
                  does: 'Chặn file bị đổi đuôi (ảnh, file chạy… đặt tên .pdf): đối chiếu byte đầu file với loại đã khai, sai thì trả 415 ngay.',
                  how: [
                    'Đuôi + mimetype do trình duyệt tự khai nên làm giả được; ở đây đọc nội dung thật của file.',
                    'PDF phải có `%PDF-` trong 1024 byte đầu; DOCX phải bắt đầu bằng mã ZIP `PK\\x03\\x04`.',
                    'Sai → xoá trắng buffer, trả 415 `FILE_SIGNATURE_MISMATCH` kèm lời giải thích, không mở worker đọc file.'
                  ],
                  note: 'Không có file (người dùng dán chữ) thì bỏ qua.'
                }),
                validator('Kiểm tra body', 'validators/intake.validator.ts', {
                  symbols: ['intakeJdSchema'],
                  does: 'Body chỉ được có `label` (tên gợi nhớ) và `text` (chữ dán vào); không nhận query, không nhận trường lạ.'
                }),
                controller('Nhận JD', 'controllers/intake.controller.ts', {
                  symbols: ['createJobRequirementProfile'],
                  does: 'Lấy chữ từ file (hoặc chữ dán), gọi service bóc tách JD, trả 201 kèm hồ sơ yêu cầu công việc.',
                  how: [
                    '`resolveRawText`: có file thì chọn parser theo mimetype và đọc chữ; đọc xong xoá trắng buffer file khỏi bộ nhớ.',
                    'Không có file thì dùng `text` dán vào (`sourceFormat = PASTED`); không có cả hai → 400 `INTAKE_INPUT_REQUIRED`.',
                    'Gọi `extractJobRequirementProfile({ userId, label, rawText, sourceFormat })`.'
                  ],
                  children: [
                    util('Chọn parser theo mimetype', 'utils/parsers/FileParserFactory.ts', {
                      symbols: ['FileParserFactory'],
                      does: 'Trả về bộ đọc phù hợp: `PdfParser` cho PDF, `DocxParser` cho DOCX; loại khác báo 415.',
                      children: [
                        util('Đọc PDF/DOCX trong worker cô lập', 'utils/parsers/isolated-parser.ts', {
                          symbols: ['parseIsolated'],
                          does: 'Đọc chữ trong file bằng thư viện bên thứ ba nhưng chạy trong một worker riêng, bị giới hạn, để file độc hại không phá được server.',
                          how: [
                            'Kiểm tra "chữ ký" file: PDF phải có `%PDF-` trong 1024 byte đầu, DOCX phải bắt đầu bằng mã ZIP (`PK..`).',
                            'Tối đa 4 file đọc cùng lúc; mỗi worker có biến môi trường rỗng, giới hạn RAM và bị huỷ nếu quá thời gian.',
                            'PDF dùng `pdf-parse` (giữ cấu trúc dòng), DOCX dùng `mammoth` (+ `yauzl` kiểm tra file nén).',
                            'Lỗi bất kỳ → báo "không đọc được file" chung, không lộ chi tiết.'
                          ]
                        })
                      ]
                    }),
                    service('Bóc tách yêu cầu công việc', 'services/intake/DocumentExtractionService.ts', {
                      symbols: ['extractJobRequirementProfile'],
                      does: 'Biến chữ của JD thành danh sách yêu cầu có cấu trúc (kỹ năng, mức bắt buộc, số năm…), có cache để không gọi AI lại cho cùng nội dung.',
                      how: [
                        '`ParseQualityGuard.evaluate(text, "JD")` kiểm tra trước: không phải JD, hoặc là CV tải nhầm ô → 422 ngay (không tốn token AI).',
                        'Rút gọn chữ, cắt tối đa 10.000 ký tự, tính `sourceHash` (sha256 của nội dung).',
                        'Đã có bản bóc tách bằng AI cùng hash và cùng phiên bản bộ bóc tách → trả luôn (0 token).',
                        'Gọi AI (`extractJdSafely`) với danh sách mã kỹ năng hợp lệ; AI lỗi → dùng bản cũ nếu có, không thì bóc tách dự phòng `lexicalExtractJd`.',
                        'Hậu kiểm: AI khai `documentType` khác "JD" → 422 `JD_LOOKS_LIKE_CV` / `JD_NOT_A_JD`; không ra yêu cầu nào → 422 `JD_NO_REQUIREMENTS`. Không lưu gì.',
                        'Đổi mã kỹ năng thành id `SkillNode`. Mã lạ và tên AI để ở `unmappedTerms` được thử khớp đúng alias trước (`resolveSkillTerms`, F-17.2: \"Kafka\" → MESSAGE_QUEUE) rồi gắn vào yêu cầu có nhắc tên đó; còn lại mới vào `unmappedTerms`. Trọng số mặc định: MUST 1.0, NICE 0.5, PLUS 0.25.',
                        'Lưu kèm điểm chất lượng file của guard, cập nhật bản cũ hoặc tạo bản mới.'
                      ],
                      children: [
                        service('Từ chối file xấu / sai loại', 'services/intake/ParseQualityGuard.ts', {
                          symbols: ['evaluate', 'rejectionError'],
                          does: 'Với JD: chặn file không đọc được, không phải JD hoặc thực ra là CV; JD bố cục nhiều cột chỉ cảnh báo.',
                          how: [
                            '< 80 ký tự → `JD_NO_TEXT_LAYER` (dán chữ: `JD_TOO_SHORT`); tỉ lệ chữ cái < 45% → `JD_UNREADABLE`.',
                            'Điểm "giống CV" ≥ 3 và hơn điểm "giống JD" ≥ 2 → `JD_LOOKS_LIKE_CV`; điểm "giống JD" < 2 → `JD_NOT_A_JD`.',
                            'Vẫn chấm `confidence` + cảnh báo chất lượng để hiện cho người dùng.'
                          ],
                          children: [
                            service('Chấm "giống CV / giống JD"', 'services/intake/DocumentKindClassifier.ts', {
                              symbols: ['scoreDocumentKind', 'judgeDocumentKind'],
                              does: 'Đếm 0 token bao nhiêu nhóm dấu hiệu CV và JD xuất hiện trong văn bản, để biết file có đúng loại không hay bị tải nhầm ô.',
                              how: [
                                'Bỏ dấu, chữ thường (kể cả "đ" → "d").',
                                'Tiêu đề mục chỉ tính khi đứng đầu dòng: CV (Kinh nghiệm, Học vấn, Kỹ năng, Dự án, Mục tiêu…), JD (Mô tả công việc, Yêu cầu, Trách nhiệm, Quyền lợi, Mức lương…).',
                                'Cụm từ tìm khắp văn bản: CV (mốc "2021 - nay", GPA, ngày sinh, link LinkedIn/GitHub, "tôi đã…"), JD ("ít nhất 2 năm", "ưu tiên", "ứng viên", "gửi CV", lương, bảo hiểm…).'
                              ],
                              note: 'Bài viết có chữ "skills" trong câu văn không bị tính là tiêu đề, nên văn bản dài bất kỳ không còn lọt như trước.'
                            })
                          ]
                        }),
                        repository('Tra cache theo hash file', 'repositories/job-requirement-profile.repository.ts', {
                          symbols: ['findByUserAndHash'],
                          does: 'Tìm JD đang ACTIVE của cùng người dùng có cùng `sourceHash` (cùng nội dung đã tải trước đó).'
                        }),
                        ai('AI bóc tách có cấu trúc', 'services/ai/extraction-prompt.ts', {
                          symbols: ['extractJdSafely', 'EXTRACTION_PROMPT_VERSION'],
                          does: 'Gửi JD cho AI kèm hướng dẫn và danh sách mã kỹ năng được phép, nhận về JSON rồi kiểm tra đúng khuôn trước khi dùng.',
                          how: [
                            'Dựng prompt `jdExtractionPrompt`: phần hướng dẫn tin cậy tách riêng khỏi nội dung JD (coi JD là dữ liệu, không làm theo lệnh trong đó).',
                            'Gọi `provider.extractDocument("JD", ...)` (Gemini mặc định).',
                            '`validateJdExtraction` kiểm tra JSON bằng zod; sai khuôn coi như AI lỗi.'
                          ],
                          note: 'AI phải khai `documentType` (CV / JD / OTHER) để bắt file tải nhầm. Sửa nội dung prompt thì phải tăng `EXTRACTION_PROMPT_VERSION` (hiện `EXTRACT-v5`).'
                        }),
                        service('Bóc tách dự phòng không dùng AI', 'services/intake/DocumentExtractionService.ts', {
                          symbols: ['lexicalExtractJd', 'jdHeadingNecessity'],
                          does: 'Khi AI lỗi: đọc từng dòng JD, tìm tên kỹ năng bằng `SkillNormalizer`, đoán mức bắt buộc theo từ khoá trên dòng hoặc tiêu đề mục. Không tốn token.',
                          how: [
                            'Tách mỗi dòng thành các đoạn có thể là tên kỹ năng, khớp với cây kỹ năng (độ tin cậy ≥ 0.5).',
                            'Dòng không có kỹ năng: `jdHeadingNecessity` xem có phải tiêu đề mục không ("Yêu cầu bắt buộc:" mở mục MUST, "Ưu tiên:" mở mục NICE, tiêu đề khác như "Quyền lợi:" đóng mục). Gạch đầu dòng không bao giờ là tiêu đề.',
                            'Dòng có kỹ năng: từ khoá ngay trên dòng ("bắt buộc", "yêu cầu", "required" → MUST; "ưu tiên", "nice to have" → NICE) thắng; không có thì theo mục đang mở; không có mục → NICE (F-17.1).',
                            'Kết quả lưu với `extractionMode = LEXICAL`, nên lần tải sau cùng nội dung sẽ thử AI lại.'
                          ]
                        }),
                        service('Chuẩn hoá tên kỹ năng', 'services/taxonomy/SkillNormalizer.ts', {
                          symbols: ['match', 'computeStrength'],
                          does: 'Đổi cách viết tự do ("ReactJS", "react.js") thành đúng một kỹ năng trong cây kỹ năng của hệ thống.',
                          how: [
                            'Khớp chính xác theo bảng bí danh (độ tin cậy 1.0).',
                            'Không có thì trượt cụm 1–3 từ trong câu để tìm bí danh (0.9). Bí danh "mơ hồ" (go, node, rest, express, spring, bi, cap…) nằm giữa câu chỉ tính khi có từ ngữ cảnh gần đó (`ambiguous-aliases.ts`).',
                            'Vẫn không có thì so gần đúng (Levenshtein ≤ 2) với bí danh dài ≥ 7 ký tự.'
                          ],
                          note: 'Từ không khớp được gom vào `unmappedTerms`; job hằng ngày dùng chúng để đề xuất kỹ năng mới cho admin duyệt. "I go to work", "em bị lỗi", "nâng cấp" không còn bị nhận thành Go / BI / CAP (F-02).'
                        }),
                        model('Hồ sơ yêu cầu công việc', 'models/job-requirement-profile.model.ts', {
                          does: 'Collection `JobRequirementProfile`: danh sách yêu cầu (`REQ-01`…), nhiệm vụ, quyền lợi, chất lượng file, gợi ý phỏng vấn, `sourceHash`.'
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Từ file / chữ JD đến bản ghi `JobRequirementProfile` có cấu trúc.' }
    ),
    group(
      'Tải CV',
      [
        apiClient('Gửi file CV', 'services/api/intakeApi.ts', {
          symbols: ['createCandidateProfile'],
          does: 'Gửi CV lên POST /intake/cv: có file thì gửi multipart (trường `cvFile`), không có thì gửi JSON `{ text }`.',
          children: [
            route('intake.route.ts', '/intake', 'POST', '/cv', {
              does: 'Cửa vào tải CV, cùng chuỗi kiểm tra như tải JD (đăng nhập, vai trò, hạn mức ngày, nhận file, kiểm tra body).',
              children: [
                middleware('Hạn mức tải JD/CV mỗi ngày', 'middlewares/intake-quota.middleware.ts', {
                  symbols: ['IntakeQuotaMiddleware'],
                  does: 'Dùng chung hạn mức với tải JD: hết lượt trong ngày → 429 `INTAKE_QUOTA_EXCEEDED`; lượt bị lỗi được trả lại.'
                }),
                middleware('Nhận file (multer, bộ nhớ)', 'middlewares/upload.middleware.ts', {
                  symbols: ['uploadMiddleware'],
                  does: 'Nhận CV vào bộ nhớ RAM: chỉ PDF / DOCX, tối đa 5MB, đuôi file phải khớp loại file.'
                }),
                middleware('Kiểm chữ ký file (magic bytes)', 'middlewares/upload.middleware.ts', {
                  symbols: ['verifyDocumentSignature'],
                  does: 'Như ở tải JD: file bị đổi đuôi (byte đầu không phải PDF / DOCX thật) → 415 `FILE_SIGNATURE_MISMATCH`.'
                }),
                validator('Kiểm tra body', 'validators/intake.validator.ts', {
                  symbols: ['intakeCvSchema'],
                  does: 'Body chỉ được có `label` và `text`.'
                }),
                controller('Nhận CV', 'controllers/intake.controller.ts', {
                  symbols: ['createCandidateProfile'],
                  does: 'Kiểm tra người dùng đã đồng ý xử lý CV, lấy chữ từ file, gọi service bóc tách CV, trả 201 kèm hồ sơ ứng viên.',
                  how: [
                    'Chưa có `cvConsentAt` → 403 `CV_CONSENT_REQUIRED` (bật ở trang Hồ sơ).',
                    'Đọc chữ giống tải JD (`resolveRawText`), rồi gọi `extractCandidateProfile`.',
                    'Gắn tên kỹ năng (`populate skills.skillId`) trước khi trả về để giao diện hiển thị được.'
                  ],
                  children: [
                    service('Bóc tách hồ sơ ứng viên', 'services/intake/DocumentExtractionService.ts', {
                      symbols: ['extractCandidateProfile'],
                      does: 'Biến chữ của CV thành hồ sơ ứng viên: kỹ năng (kèm độ mạnh), kinh nghiệm, số năm, có link portfolio không.',
                      how: [
                        '`ParseQualityGuard` kiểm tra trước: CV xấu, không phải CV hoặc là JD tải nhầm ô bị từ chối ngay với lỗi 422 (không tốn token AI).',
                        '`CvSanitizer` che email, số điện thoại, khối thông tin liên hệ và cắt độ dài; tính `sourceHash` trên chữ đã làm sạch.',
                        'Có bản AI cùng hash → trả luôn. Không thì gọi AI `extractCvSafely`; lỗi thì dùng bản cũ hoặc `lexicalExtractCv`.',
                        'Hậu kiểm: AI khai `documentType` khác "CV" → 422 `CV_LOOKS_LIKE_JD` / `CV_NOT_A_CV`; không ra kỹ năng, kinh nghiệm, dự án, học vấn hay chứng chỉ nào → 422 `CV_NO_CONTENT`. Không lưu gì.',
                        'Map kinh nghiệm / dự án trước (FITYEARS-1). Với mỗi kỹ năng: đổi mã sang id. Mã lạ / tên ở `unmappedTerms` khớp đúng alias thì đổi sang kỹ năng có sẵn (F-17.2, `resolveSkillTerms`); tên AI để ở `unmappedTerms` mà có trong chữ CV được thêm thành kỹ năng, nguồn theo mục CV chứa nó (`skillsFromUnmappedTerms`). Còn lại mới vào `unmappedTerms`.',
                        'FITYEARS-1: số năm dùng / năm dùng gần nhất của kỹ năng lấy từ mốc năm các mục kinh nghiệm có kỹ năng đó (`deriveSkillYears`, "nay" = năm hiện tại); số AI đoán chỉ dùng khi không có mốc năm. Rồi mới tính `strength` bằng `computeStrength`.',
                        'Bản AI: hậu kiểm từng kỹ năng có thật trong chữ CV không (`verifySkillsAgainstText`); không thấy thì gắn `textVerified: false` và hạ bằng chứng.',
                        'Tên công ty trong kinh nghiệm luôn ghi `[REDACTED]`; tổng số năm tính từ mốc năm các mục kinh nghiệm (`deriveTotalYears`), không có mốc năm mới dùng số AI.'
                      ],
                      children: [
                        service('Từ chối file xấu / sai loại', 'services/intake/ParseQualityGuard.ts', {
                          symbols: ['evaluate'],
                          does: 'Chặn CV không dùng được hoặc không phải CV trước khi gọi AI, trả lỗi 422 kèm mã lý do để giao diện giải thích cho người dùng.',
                          how: [
                            '< 200 ký tự: tải file (thường là PDF scan ảnh) → `CV_NO_TEXT_LAYER`; dán chữ → `CV_TOO_SHORT` "CV quá ngắn" (F-11).',
                            'Tỉ lệ chữ cái < 45% (ký tự rác) → `CV_UNREADABLE`.',
                            'Bố cục nhiều cột bị đọc lẫn quá nặng → `CV_LAYOUT_COMPLEX`.',
                            'Điểm "giống JD" ≥ 3 và hơn điểm "giống CV" ≥ 2 → `CV_LOOKS_LIKE_JD` (tải JD vào ô CV).',
                            'Điểm "giống CV" < 2 (bài viết, hoá đơn…, dài bao nhiêu cũng vậy) → `CV_NOT_A_CV`.'
                          ],
                          note: 'Điểm "giống CV / giống JD" tính bằng `DocumentKindClassifier` (xem nhánh tải JD).'
                        }),
                        service('Che thông tin liên hệ / PII', 'services/intake/CvSanitizer.ts', {
                          symbols: ['CvSanitizer', 'redactContacts'],
                          does: 'Làm sạch CV trước khi gửi AI: bỏ ký tự ẩn, nối dòng bị gãy, xoá khối liên hệ, thay email / số điện thoại bằng `[REDACTED]`.',
                          how: [
                            'Chuẩn hoá Unicode (NFKC), bỏ ký tự điều khiển và ký tự gạch đầu dòng.',
                            'Thay link bằng nhãn (`[GITHUB_REPO]`, `[GITHUB_PROFILE]`, `[LINKEDIN]`, link khác thành `[URL]`): vẫn biết CV có portfolio mà không gửi URL thật cho AI.',
                            'Cắt còn tối đa 10.000 ký tự nhưng cố giữ đủ các mục.',
                            '`redactContacts` dùng lại cho bản nháp "CV theo JD".'
                          ]
                        }),
                        service('Hậu kiểm kỹ năng AI ghi ra', 'services/intake/skill-text-verification.ts', {
                          symbols: ['supportedSkillIds', 'verifySkillsAgainstText'],
                          does: 'Kiểm từng kỹ năng AI trích ra có thật trong chữ của CV không, để AI không thổi phồng điểm phù hợp bằng kỹ năng ứng viên không ghi.',
                          how: [
                            '`SkillNormalizer.findAllExact` tìm mọi kỹ năng có tên / alias trong CV (khớp chính xác, không đoán gần đúng). Bí danh mơ hồ đứng một mình trong một mục ("Languages: Go, Python") vẫn được tính; nằm giữa câu thì cần từ ngữ cảnh.',
                            'Kỹ năng con có trong CV thì kỹ năng cha cũng tính là có (CV ghi React → JavaScript hợp lệ).',
                            'Không thấy → `INFERRED`, bỏ số năm, độ mạnh × 0,5, `textVerified: false`; bảng duyệt hiện nhãn "Không thấy trong CV".'
                          ],
                          note: 'Không xoá kỹ năng: AI có thể suy đúng từ mô tả công việc, người dùng tự quyết khi duyệt.'
                        }),
                        repository('Tra cache theo hash file', 'repositories/candidate-profile.repository.ts', {
                          symbols: ['findByUserAndHash'],
                          does: 'Tìm CV đang ACTIVE của cùng người dùng có cùng `sourceHash`.'
                        }),
                        ai('AI bóc tách có cấu trúc', 'services/ai/extraction-prompt.ts', {
                          symbols: ['extractCvSafely', 'EXTRACTION_PROMPT_VERSION'],
                          does: 'Gửi CV đã làm sạch cho AI, nhận JSON kỹ năng / kinh nghiệm / gợi ý phỏng vấn, kiểm tra bằng zod trước khi dùng.',
                          how: [
                            'Mỗi kinh nghiệm có thêm `bullets` (EXTRACT-v5, MATCH-2 bước 3): tối đa 8 gạch đầu dòng gốc, giữ nguyên ngôn ngữ của CV, bỏ tên công ty / khách hàng; zod (`textList`) che email / SĐT / link và cắt ≤ 300 ký tự.'
                          ],
                          note: 'Dùng chung file prompt với JD; sửa prompt thì tăng `EXTRACTION_PROMPT_VERSION`. `bullets` chỉ để điền sẵn bản "CV theo JD", Fit Engine không đọc.'
                        }),
                        service('Bóc tách dự phòng không dùng AI', 'services/intake/DocumentExtractionService.ts', {
                          symbols: ['lexicalExtractCv'],
                          does: 'Khi AI lỗi: quét cả CV tìm tên kỹ năng bằng `SkillNormalizer`, đếm số lần nhắc tới mỗi kỹ năng và ghi kỹ năng nằm ở mục nào. Không tốn token.',
                          how: [
                            'Chia CV theo tiêu đề mục (`splitCvBySection` trong `cv-sections.ts`): Kỹ năng / Kinh nghiệm / Dự án / Học vấn / Chứng chỉ / khác.',
                            'Dòng ở mục kinh nghiệm, dự án, học vấn, chứng chỉ: tìm thêm mọi tên kỹ năng trong câu (`findAllExact`).',
                            'Nguồn kỹ năng (`lexicalSkillSource`) = mục có bằng chứng mạnh nhất; chỉ ở mục Kỹ năng → `SKILL_SECTION` (F-05, Fit tính giảm). Ghi thêm `listedInSkillsSection`.'
                          ],
                          note: 'Bản dự phòng không biết số năm dùng hay kinh nghiệm theo dự án, nên điểm Fit sẽ kém chính xác hơn.'
                        }),
                        service('Chia CV theo mục (bản dự phòng)', 'services/intake/cv-sections.ts', {
                          symbols: ['splitCvBySection', 'lexicalSkillSource'],
                          does: 'Gắn mỗi dòng CV với mục chứa nó theo tiêu đề gần nhất, rồi chọn nguồn của từng kỹ năng: có trong kinh nghiệm / dự án hay chỉ được liệt kê.',
                          note: 'Dòng "Kỹ năng sử dụng: …" trong một dự án vẫn thuộc dự án. CV không có tiêu đề nào nhận ra được thì không phạt (nguồn EXPERIENCE).'
                        }),
                        service('Chuẩn hoá tên kỹ năng', 'services/taxonomy/SkillNormalizer.ts', {
                          symbols: ['match', 'computeStrength'],
                          does: 'Khớp tên kỹ năng với cây kỹ năng, và tính độ mạnh 0–1 của từng kỹ năng trong CV.',
                          how: [
                            '`match`: khớp chính xác → cụm từ → gần đúng (như ở nhánh JD).',
                            '`computeStrength` = 35% nơi dùng (có trong kinh nghiệm / dự án: 1,0; chỉ liệt kê ở mục Kỹ năng: 0,6) + 30% số lần nhắc (tối đa 3) + 35% số năm dùng (tối đa 3).'
                          ],
                          note: 'FITYEARS-1: trước 15/12/2026 hệ số đầu lấy theo `evidence` (EXPLICIT → 0,6), lệch thiết kế §8.2: kỹ năng ghi rõ trong CV bị chấm thấp hơn kỹ năng AI suy ra.'
                        }),
                        service('Số năm dùng kỹ năng từ mốc năm kinh nghiệm', 'services/intake/skill-usage.ts', {
                          symbols: ['deriveSkillYears', 'deriveTotalYears', 'isUsedInWork'],
                          does: 'Tính số năm dùng, năm dùng gần nhất của từng kỹ năng và tổng số năm kinh nghiệm bằng code, từ năm bắt đầu / kết thúc của các mục kinh nghiệm. Không tốn token.',
                          how: [
                            'Mục đang làm (`toYear` null) tính tới năm hiện tại; hai việc chồng thời gian không cộng đôi; việc trong cùng một năm tính 1 năm.',
                            '`isUsedInWork`: kỹ năng có nguồn kinh nghiệm / dự án, hoặc nằm trong danh sách kỹ năng của một mục kinh nghiệm / dự án.'
                          ],
                          note: 'Vì sao: prompt không cho AI biết năm nay, nên "06/2023 - nay" bị ghi 1 năm và không có năm dùng gần nhất; CV đủ mọi yêu cầu chỉ được ~79 điểm Fit.'
                        }),
                        model('Hồ sơ ứng viên', 'models/candidate-profile.model.ts', {
                          does: 'Collection `CandidateProfile`: kỹ năng (độ mạnh, bằng chứng, số năm), kinh nghiệm, tổng số năm, chất lượng file, gợi ý phỏng vấn, `sourceHash`.'
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Từ file / chữ CV đến bản ghi `CandidateProfile`, có kiểm tra đồng ý, chặn file xấu và che thông tin cá nhân.' }
    ),
    group(
      'Sửa / xoá hồ sơ đã bóc tách',
      [
        apiClient('Sửa, xoá JD/CV', 'services/api/intakeApi.ts', {
          symbols: ['updateJobProfile', 'updateCandidateProfile', 'deleteJobProfile', 'deleteCandidateProfile'],
          does: 'Các hàm gửi chỉnh sửa (PATCH) hoặc xoá (DELETE) một JD / CV đã bóc tách.',
          children: [
            route('intake.route.ts', '/intake', 'PATCH', '/job-profiles/:id', {
              does: 'Cửa vào lưu chỉnh sửa JD (nhãn, yêu cầu, lĩnh vực, hình thức làm việc…).',
              children: [
                controller('Sửa JD', 'controllers/intake.controller.ts', {
                  symbols: ['updateJobRequirementProfile'],
                  does: 'Kiểm tra JD thuộc người dùng, lưu chỉnh sửa và ghi `editHash` mới để lần tính Fit sau không dùng kết quả cũ.',
                  how: [
                    'Tìm theo `_id` + `userId`; không phải của mình → 404.',
                    'Cập nhật các trường gửi lên, kèm `editHash` mới sinh từ mã trước (`editHash` hoặc `sourceHash`) + nội dung sửa (`deriveEditHash`).',
                    'Giữ nguyên `sourceHash` (mã băm chữ gốc), nên tải lại đúng tài liệu này vẫn trúng bộ đệm bóc tách và trả bản đã sửa.'
                  ],
                  note: 'Kết quả Fit được cache theo `editHash ?? sourceHash`. Trước P6-14 bước này ghi đè `sourceHash` (kèm giờ), làm bộ đệm bóc tách không bao giờ trúng vì giao diện `/setup` luôn gửi PATCH ở bước xác nhận.'
                })
              ]
            }),
            route('intake.route.ts', '/intake', 'PATCH', '/candidate-profiles/:id', {
              does: 'Cửa vào lưu chỉnh sửa CV (nhãn, kỹ năng, tổng số năm, có portfolio).',
              children: [
                controller('Sửa CV', 'controllers/intake.controller.ts', {
                  symbols: ['updateCandidateProfile'],
                  does: 'Giống sửa JD: kiểm tra chủ sở hữu, lưu chỉnh sửa, ghi `editHash` mới (giữ `sourceHash`), trả về kèm tên kỹ năng.'
                })
              ]
            }),
            route('intake.route.ts', '/intake', 'DELETE', '/candidate-profiles/:id', {
              does: 'Cửa vào xoá một CV đã lưu.',
              children: [
                controller('Xoá CV', 'controllers/intake.controller.ts', {
                  symbols: ['deleteCandidateProfile'],
                  does: 'Kiểm tra chủ sở hữu rồi xoá CV cùng mọi kết quả Fit tính từ CV đó.',
                  children: [
                    repository('Xoá cascade kết quả Fit', 'repositories/fit-assessment.repository.ts', {
                      symbols: ['deleteByCandidateProfileId'],
                      does: 'Xoá mọi `FitAssessment` có `candidateProfileId` này, để không còn báo cáo trỏ tới CV đã xoá.'
                    })
                  ]
                })
              ]
            }),
            route('intake.route.ts', '/intake', 'DELETE', '/job-profiles/:id', {
              does: 'Cửa vào xoá một JD đã lưu.',
              children: [
                controller('Xoá JD', 'controllers/intake.controller.ts', {
                  symbols: ['deleteJobProfile'],
                  does: 'Kiểm tra chủ sở hữu rồi xoá JD cùng mọi kết quả Fit tính từ JD đó.',
                  children: [
                    repository('Xoá cascade kết quả Fit', 'repositories/fit-assessment.repository.ts', {
                      symbols: ['deleteByJobProfileId'],
                      does: 'Xoá mọi `FitAssessment` có `jobProfileId` này.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ],
      { does: 'Người dùng sửa kết quả bóc tách (AI có thể đọc sai) hoặc xoá JD / CV; xoá thì kéo theo các báo cáo Fit liên quan.' }
    )
  ]
};
