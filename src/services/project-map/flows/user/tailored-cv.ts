// Tác dụng: Luồng "CV theo JD" trên sơ đồ: dựng bản nháp CV từ hồ sơ + báo cáo Fit, chèn gợi ý, nhờ AI viết lại
//   có kiểm tra bịa đặt, tính điểm ước tính 0 token, tự lưu, xuất DOCX / PDF.
import { FeatureFlowSpec } from '../../flow-types';
import { ai, apiClient, component, controller, group, hook, middleware, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'tailored-cv',
  title: 'CV theo JD',
  group: 'USER',
  summary:
    'Nửa phải của màn hình /fit/:id (trước MATCH-2 là trang riêng /fit/:id/cv): từ một báo cáo Fit, hệ thống dựng sẵn bản CV nhắm vào JD đó. Người dùng chấp nhận các gợi ý chèn ý, nhờ AI viết lại câu (AI bị cấm thêm số liệu / công nghệ không có thật), xem điểm phù hợp ước tính thay đổi ngay (không tốn token), rồi xuất DOCX hoặc in PDF.',
  children: [
    group(
      'Sửa CV ngay trên màn hình /fit/:id',
      [
        hook('Tải / lưu bản nháp', 'features/TailoredCv/useTailoredCv.ts', {
          symbols: ['useTailoredCv'],
          does: 'Tải bản nháp từ server, giữ mọi chỉnh sửa, tự lưu sau 1,5 giây kể từ lần gõ cuối, cập nhật điểm ước tính sau mỗi lần lưu.',
          how: [
            'Mở trang: gọi `getTailoredCv` → nhận bản nháp (đã lưu hoặc dựng lần đầu), danh sách gợi ý chèn, điểm ước tính.',
            'Mỗi thay đổi hẹn giờ 1.500 ms rồi gọi `saveTailoredCv`; trạng thái hiện "đang lưu / đã lưu / lỗi".',
            'Tải song song báo cáo Fit + danh sách JD (để có kết quả chấm từng yêu cầu, câu trả lời xác nhận và tên yêu cầu); một trong ba lời gọi lỗi thì cả màn hình báo lỗi vì danh sách yêu cầu cần đủ ba.',
            'Chèn gợi ý (thành câu đề xuất chờ Giữ / Bỏ: `markInserted`, `editPending`, `keepPending`, `dropPending`), nhờ AI viết lại (có thể kèm câu người dùng dán), trả lời / hoàn tác / đổi ý xác nhận kỹ năng đều đi qua hook này.',
            '`suggestAll` (MATCH-2 bước 4): lưu bản nháp ngay, gọi "Gợi ý sửa tất cả" một lần, nhận lại danh sách gợi ý mới + `aiKeys` (các câu AI vừa viết).',
            'Thông tin liên hệ (tên, email, điện thoại…) chỉ đọc / ghi localStorage, KHÔNG gửi lên server.'
          ],
          children: [
            apiClient('API CV theo JD', 'services/api/fitApi.ts', {
              symbols: ['getTailoredCv', 'saveTailoredCv', 'suggestRewrite', 'suggestRewriteAll', 'confirmRequirement'],
              does: 'Năm hàm: lấy / lưu bản nháp (GET / PUT), xin gợi ý viết lại một dòng hoặc tất cả (POST rewrite-suggestions, …/all), xác nhận có / không có kỹ năng.',
              children: [
                route('fit.route.ts', '/fit-assessments', 'GET', '/:id/tailored-cv', {
                  does: 'Cửa vào lấy bản nháp CV theo JD của một báo cáo Fit.',
                  children: [
                    controller('Lấy bản nháp', 'controllers/fit.controller.ts', {
                      symbols: ['getTailoredCv'],
                      does: 'Gọi `tailoredCvService.get(userId, id)` và trả về bản nháp + gợi ý + điểm ước tính.',
                      children: [
                        service('Dựng bản nháp lần đầu', 'services/fit/TailoredCvService.ts', {
                          symbols: ['get', 'buildInitialDraft', 'buildInserts'],
                          does: 'Trả bản nháp đã lưu; chưa lưu lần nào thì dựng bản đầu tiên từ hồ sơ CV, kèm danh sách câu có thể chèn để lấp lỗ hổng.',
                          how: [
                            '`buildInitialDraft`: đưa kỹ năng đáp ứng yêu cầu JD lên đầu (MUST trước), với lỗ hổng RENAME thì ghi tên kỹ năng theo cách JD gọi kèm tên trong CV, ví dụ "SQL (PostgreSQL)"; không liệt kê trùng.',
                            'Mục kinh nghiệm lấy sẵn gạch đầu dòng gốc từ hồ sơ CV (`experiences[].bullets`, EXTRACT-v5), bỏ dấu `[REDACTED]` và câu trùng; hồ sơ bóc tách trước đó thì để trống.',
                            '`buildInserts`: mỗi hành động sửa CV (trừ LEARN) tạo một câu gợi ý, đặt vào đúng kinh nghiệm / dự án liên quan, không có thì đặt vào mục đầu tiên.',
                            'Lỗ hổng cần xác nhận (CONFIRM) cũng được liệt kê để người dùng trả lời ngay tại đây.',
                            'Cuối cùng tính điểm ước tính cho bản nháp hiện tại.'
                          ]
                        })
                      ]
                    })
                  ]
                }),
                route('fit.route.ts', '/fit-assessments', 'PUT', '/:id/tailored-cv', {
                  does: 'Cửa vào lưu bản nháp (gọi tự động mỗi khi người dùng ngừng gõ).',
                  children: [
                    validator('Kiểm tra bản nháp', 'validators/fit.validator.ts', {
                      symbols: ['saveTailoredCvSchema'],
                      does: 'Giới hạn kích thước từng phần: tiêu đề ≤ 200, tóm tắt ≤ 1.500 ký tự, ≤ 60 kỹ năng, ≤ 15 kinh nghiệm / dự án / học vấn…',
                      note: 'Không có trường thông tin liên hệ: theo chính sách riêng tư, những thông tin đó không bao giờ lên server.'
                    }),
                    controller('Lưu bản nháp', 'controllers/fit.controller.ts', {
                      symbols: ['saveTailoredCv'],
                      does: 'Gọi `tailoredCvService.save` và trả bản đã lưu + điểm ước tính mới.',
                      children: [
                        service('Làm sạch + tính điểm ước tính', 'services/fit/TailoredCvService.ts', {
                          symbols: ['save', 'sanitizeDraft', 'projectTailoredScore'],
                          does: 'Cắt gọn và che email / số điện thoại trong bản nháp, lưu vào báo cáo Fit, rồi ước tính điểm mới nếu nộp bản CV này.',
                          how: [
                            '`sanitizeDraft`: cắt khoảng trắng, giới hạn độ dài và số mục, thay email / số điện thoại lọt vào nội dung bằng `[REDACTED]`.',
                            'Lưu vào trường `tailoredCv` của `FitAssessment` kèm thời điểm cập nhật.',
                            '`projectTailoredScore`: tìm các câu người dùng TỰ thêm (không có trong bản đầu, không còn ô `[...]` chưa điền); câu nào nhắc đúng kỹ năng của một lỗ hổng SURFACE / RENAME thì coi yêu cầu đó đã đạt.',
                            'Chấm lại bằng `FitEngine` với các yêu cầu đã đạt → ra điểm và band ước tính (không bao giờ thấp hơn điểm gốc).'
                          ],
                          note: 'Điểm ước tính chỉ là phép tính lại bằng code (0 token), không phải AI đánh giá lại CV.'
                        })
                      ]
                    })
                  ]
                }),
                route('fit.route.ts', '/fit-assessments', 'POST', '/:id/rewrite-suggestions', {
                  does: 'Cửa vào xin AI gợi ý viết lại một câu trong CV cho một yêu cầu của JD.',
                  children: [
                    controller('Gợi ý viết lại', 'controllers/fit.controller.ts', {
                      symbols: ['suggestRewrite'],
                      does: 'Gọi `cvTailoringService.suggestRewrite` với `{ requirementId, actionType?, sourceText? }` và trả về gợi ý.',
                      children: [
                        service('Điều phối viết lại', 'services/fit/CvTailoringService.ts', {
                          symbols: ['suggestRewrite'],
                          does: 'Chọn hành động có thể viết lại (SURFACE / RENAME / QUANTIFY), nhờ AI đề xuất câu, lọc bỏ câu bịa đặt, không còn câu nào thì dùng mẫu điền chỗ trống.',
                          how: [
                            'Yêu cầu chỉ có hành động CONFIRM → 409 `REWRITE_NEEDS_CONFIRMATION` (phải xác nhận có kỹ năng trước); không có hành động nào → 404.',
                            'Gom "văn bản được phép dựa vào" từ CV gốc và danh sách kỹ năng thật sự có trong đó.',
                            'Gọi `rewriteCvBulletWithAi`, mỗi câu AI trả về qua `auditRewrite`; câu bị loại thì bỏ.',
                            'Còn câu hợp lệ → `mode = AI`; không còn → `templateRewrite` (`mode = TEMPLATE`). Kết quả lưu vào `rewriteSuggestions` của báo cáo.'
                          ],
                          children: [
                            ai('Prompt viết lại bullet', 'services/ai/cv-rewrite-prompt.ts', {
                              symbols: ['rewriteCvBulletWithAi', 'CV_REWRITE_PROMPT_VERSION'],
                              does: 'Gửi câu gốc + yêu cầu JD cho AI với luật: chỉ đổi câu chữ, số liệu không có thì để dạng `[placeholder]`; nhận JSON các phương án.',
                              how: [
                                'Dựng prompt `cvRewritePrompt`, gọi `provider.extractDocument("CV_REWRITE", …)`.',
                                'Kiểm tra JSON bằng `validateCvRewrite`.',
                                'Mọi lỗi (AI hỏng, sai khuôn) đều trả `null` để bên gọi chuyển sang mẫu, không làm hỏng trang.'
                              ],
                              note: 'Sửa prompt thì tăng `CV_REWRITE_PROMPT_VERSION` (hiện `CVREWRITE-v2`: cấm thêm vai trò, quy mô, bối cảnh khách hàng/doanh nghiệp).'
                            }),
                            service('Chống bịa đặt', 'services/fit/RewriteGuard.ts', {
                              symbols: ['auditRewrite', 'hasInventedNumbers', 'findInventedClaim', 'templateRewrite'],
                              does: 'Kiểm tra câu AI viết lại có trung thực không; nếu AI không dùng được thì tạo câu mẫu có chỗ trống cho người dùng tự điền.',
                              how: [
                                'Loại `UNCHANGED` nếu câu giống hệt câu gốc.',
                                'Loại `INVENTED_NUMBER` nếu có con số không xuất hiện trong CV gốc (trừ dạng `[placeholder]`).',
                                'Loại `UNBACKED_SKILL` nếu nhắc tới kỹ năng mà CV không có.',
                                'Loại `SWAPPED_SKILL` nếu viết lại một câu mà bỏ công nghệ của câu đó để thay bằng công nghệ khác ("bằng ReactJS" → "bằng Next.js").',
                                '`findInventedClaim` (0 token) loại tiếp `INVENTED_NUMBER` (số viết bằng chữ: "hàng nghìn", "bốn mươi phần trăm"), `INVENTED_ROLE` ("trưởng nhóm", "dẫn dắt", "led") và `INVENTED_CONTEXT` ("khách hàng", "doanh nghiệp", "thực tế", "production") khi câu gốc + tiêu đề mục không có từ cùng loại.',
                                '`templateRewrite` tạo câu mẫu theo loại hành động, VD: "Phát triển [tính năng/module] bằng <kỹ năng JD>…, giúp [kết quả đo được]."'
                              ]
                            })
                          ]
                        })
                      ]
                    })
                  ]
                }),
                route('fit.route.ts', '/fit-assessments', 'POST', '/:id/rewrite-suggestions/all', {
                  does: 'Cửa vào "✨ Gợi ý sửa tất cả" (MATCH-2 bước 4): một lần gọi AI viết lại câu CV cho mọi dòng còn sửa được.',
                  children: [
                    validator('Kiểm tra danh sách câu', 'validators/fit.validator.ts', {
                      symbols: ['rewriteAllSchema'],
                      does: 'Body tuỳ chọn `items`: tối đa 50 cặp `{ requirementId, actionType }` (SURFACE / RENAME / QUANTIFY); bỏ trống = mọi câu sửa được.'
                    }),
                    middleware('Hạn mức ngày', 'middlewares/intake-quota.middleware.ts', {
                      symbols: ['IntakeQuotaMiddleware'],
                      does: 'Mỗi lần bấm tính một lượt trong hạn mức tải JD/CV mỗi ngày; trả lỗi (AI hỏng 503, không còn gì 409) thì lượt được trả lại.'
                    }),
                    controller('Gợi ý sửa tất cả', 'controllers/fit.controller.ts', {
                      symbols: ['suggestRewriteAll'],
                      does: 'Gọi `rewriteAllService.suggestAll(userId, id, items)`, trả `{ view, summary }` (bản nháp + gợi ý mới, số câu AI / câu mẫu / câu bị loại).',
                      children: [
                        service('Viết lại hàng loạt', 'services/fit/RewriteAllService.ts', {
                          symbols: ['suggestAll', 'buildCandidates'],
                          does: 'Gửi AI một lần mọi câu gợi ý còn sửa được kèm gạch đầu dòng thật của mục đích; RewriteGuard kiểm từng câu, câu đạt lưu lại kèm câu gốc được viết lại.',
                          how: [
                            'Lấy bản nháp + gợi ý hiện tại (`TailoredCvService.get`), chọn SURFACE / RENAME / QUANTIFY có chỗ đặt, lọc theo `items`, tối đa 10, lợi điểm cao trước. Không còn gì → 409 `REWRITE_NOTHING_TO_DO`.',
                            'Mỗi mục: gạch đầu dòng của mục kinh nghiệm / dự án đích (bỏ câu còn `[...]`), kỹ năng được phép nêu (CV có + kỹ năng của yêu cầu trừ QUANTIFY + tên có trong mục).',
                            'AI trả `basedOn` (câu được viết lại) hoặc null (câu mới). `auditRewrite` đối chiếu với đúng câu gốc đó + tiêu đề mục; hai mục cùng viết lại một câu thì mục sau bị loại.',
                            'AI lỗi / sai khuôn → 503 `AI_REWRITE_UNAVAILABLE` (không ghi gì). Câu đạt → `rewriteSuggestions` (mode AI, `replaces` = câu gốc); câu bị loại → dòng đó giữ câu mẫu.'
                          ],
                          note: 'Không đổi điểm: điểm chỉ đổi khi bản nháp đổi (người dùng Giữ / điền câu). Câu dùng lại đúng luật trung thực của luồng từng dòng.',
                          children: [
                            ai('Prompt viết lại hàng loạt', 'services/ai/cv-rewrite-batch-prompt.ts', {
                              symbols: ['rewriteCvBatchWithAi', 'CV_REWRITE_BATCH_PROMPT_VERSION', 'MAX_BATCH_ITEMS'],
                              does: 'Một prompt cho nhiều yêu cầu: mỗi mục trả đúng một câu `{ id, basedOn, suggested, rationale }`; số liệu không có thì `[placeholder]`.',
                              how: [
                                'Dựng `cvRewriteBatchPrompt` (1–10 mục, ≤ 8 gạch đầu dòng mỗi mục), gọi `provider.extractDocument("CV_REWRITE", …)`.',
                                '`validateCvRewriteBatch`: khoá lạ ở gốc → lỗi; mục sai khuôn bị bỏ riêng; `basedOn` ngoài phạm vi → null.'
                              ],
                              note: 'Sửa prompt thì tăng `CV_REWRITE_BATCH_PROMPT_VERSION` (hiện `CVREWRITE-BATCH-v2`).'
                            })
                          ]
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        }),
        component('Trình soạn CV', 'features/TailoredCv/CvEditor.tsx', {
          symbols: ['CvEditor', 'PendingCard'],
          does: 'Form sửa từng mục của CV; câu gợi ý vừa áp dụng nằm tại chỗ trong khung nét đứt (sửa được, Giữ / Bỏ), kiểu Huntr / Jobscan.',
          how: [
            'Gạch đầu dòng thường soạn chung một ô; mỗi câu đề xuất một khung riêng có "Đề xuất cho: <yêu cầu>" (bấm để mở dòng đó bên trái).',
            'Giữ chỉ bấm được khi đã thay hết `[...]` bằng thông tin thật (không để câu mẫu vào CV chính thức); Giữ → thành gạch đầu dòng thường.',
            'Bỏ → xoá câu khỏi bản nháp, dòng yêu cầu quay lại bước gợi ý sau lần lưu kế tiếp. Câu AI viết lại một câu có sẵn (bước 4) hiện "Thay cho câu gốc"; Bỏ thì trả câu gốc về đúng chỗ.',
            'Tải DOCX / PDF khi còn câu đề xuất chưa duyệt thì hỏi lại (file vẫn có các câu đó).'
          ],
          note: 'Danh sách câu đề xuất chỉ lưu ở localStorage theo từng báo cáo (`tailored-cv:pending:<id>`); điểm vẫn do server tính trên nội dung bản nháp.',
          children: [
            component('Câu đề xuất trong CV', 'features/TailoredCv/pendingSuggestions.ts', {
              symbols: ['applySuggestion', 'placeSuggestion', 'splitBullets', 'mergeNormal', 'replaceBullet', 'removeBullet', 'prunePending', 'countPending', 'hasPlaceholder'],
              does: 'Hàm thuần: đưa câu gợi ý vào CV (thay câu gốc hoặc thêm cuối), tách / ghép câu thường với câu đề xuất, sửa / xoá một câu, dọn câu không còn.',
              how: [
                'Nhận ra câu đề xuất theo nội dung HIỆN TẠI: sửa trong khung thì cập nhật luôn nội dung đã lưu, nên không phải đoán khớp chỗ trống.',
                'Mở trang thì `prunePending` bỏ các câu không còn trong bản nháp.',
                '`applySuggestion` (bước 4): có `replaces` và câu gốc còn nguyên văn → thay đúng chỗ, trả câu gốc để Bỏ hoàn lại; không thì thêm cuối mục. `mergeNormal` giữ vị trí câu đề xuất khi người dùng sửa ô câu thường.'
              ]
            }),
            component('Thao tác sửa bản nháp', 'features/TailoredCv/draftOps.ts', {
              symbols: ['findPlaceholders'],
              does: 'Hàm thuần: tìm các ô `[...]` còn chưa điền trong bản nháp (chèn câu gợi ý nay ở `pendingSuggestions.ts`).',
              how: [
                '`findPlaceholders`: quét toàn bản nháp, liệt kê các `[...]` còn sót để nhắc người dùng trước khi xuất.'
              ]
            })
          ]
        }),
        component('Bản in A4 (PDF)', 'features/TailoredCv/CvPreview.tsx', {
          symbols: ['CvPreview'],
          does: 'Bố cục CV khổ A4, một cột, chữ đen nền trắng; nút "Tải PDF" in đúng phần này bằng `window.print()`.',
          note: 'Thông tin liên hệ chỉ lấy từ localStorage của trình duyệt, không gửi lên server.'
        }),
        component('Xuất DOCX', 'features/TailoredCv/exportDocx.ts', {
          symbols: ['buildCvDocx', 'downloadBlob'],
          does: 'Tạo file Word một cột, dễ đọc với phần mềm lọc CV (ATS): tiêu đề rõ, gạch đầu dòng thật, không bảng / ảnh; rồi tải về.',
          how: [
            'Nạp thư viện `docx` lúc cần (import động) để không làm nặng các trang khác.',
            'Ghép thông tin liên hệ + từng mục của bản nháp thành các đoạn văn, đóng gói thành Blob. Tiêu đề mục (Tóm tắt / Summary...) theo ngôn ngữ giao diện lúc bấm xuất.',
            '`downloadBlob` tạo link tạm và bấm giùm để trình duyệt tải file.'
          ]
        })
      ],
      { does: 'Phần sửa CV của màn hình đối chiếu: bản nháp tự lưu, trình soạn, bản in PDF và file DOCX. Danh sách yêu cầu nằm ở luồng "Đối chiếu CV ↔ JD".' }
    )
  ]
};
