// Tác dụng: Luồng "CV theo JD" trên sơ đồ: dựng bản nháp CV từ hồ sơ + báo cáo Fit, chèn gợi ý, nhờ AI viết lại
//   có kiểm tra bịa đặt, tính điểm ước tính 0 token, tự lưu, xuất DOCX / PDF.
import { FeatureFlowSpec } from '../../flow-types';
import { ai, apiClient, component, controller, group, hook, route, service, validator } from '../helpers';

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
            'Thông tin liên hệ (tên, email, điện thoại…) chỉ đọc / ghi localStorage, KHÔNG gửi lên server.'
          ],
          children: [
            apiClient('API CV theo JD', 'services/api/fitApi.ts', {
              symbols: ['getTailoredCv', 'saveTailoredCv', 'suggestRewrite', 'confirmRequirement'],
              does: 'Bốn hàm: lấy bản nháp (GET), lưu bản nháp (PUT), xin gợi ý viết lại (POST rewrite-suggestions), xác nhận có / không có kỹ năng (POST confirmations).',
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
                            '`buildInitialDraft`: đưa kỹ năng đáp ứng yêu cầu JD lên đầu (MUST trước), với lỗ hổng RENAME thì ghi tên kỹ năng theo cách JD gọi, ví dụ "ReactJS (React)".',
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
                                '`findInventedClaim` (0 token) loại tiếp `INVENTED_NUMBER` (số viết bằng chữ: "hàng nghìn", "bốn mươi phần trăm"), `INVENTED_ROLE` ("trưởng nhóm", "dẫn dắt", "led") và `INVENTED_CONTEXT` ("khách hàng", "doanh nghiệp", "thực tế", "production") khi câu gốc + tiêu đề mục không có từ cùng loại.',
                                '`templateRewrite` tạo câu mẫu theo loại hành động, VD: "Phát triển [tính năng/module] bằng <kỹ năng JD>…, giúp [kết quả đo được]."'
                              ]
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
            'Bỏ → xoá câu khỏi bản nháp, dòng yêu cầu quay lại bước gợi ý sau lần lưu kế tiếp.',
            'Tải DOCX / PDF khi còn câu đề xuất chưa duyệt thì hỏi lại (file vẫn có các câu đó).'
          ],
          note: 'Danh sách câu đề xuất chỉ lưu ở localStorage theo từng báo cáo (`tailored-cv:pending:<id>`); điểm vẫn do server tính trên nội dung bản nháp.',
          children: [
            component('Câu đề xuất trong CV', 'features/TailoredCv/pendingSuggestions.ts', {
              symbols: ['splitBullets', 'mergeNormal', 'replaceBullet', 'removeBullet', 'prunePending', 'countPending', 'hasPlaceholder'],
              does: 'Hàm thuần: tách gạch đầu dòng thành câu thường / câu đề xuất (so nguyên văn), ghép lại khi sửa, sửa / xoá một câu, dọn câu không còn.',
              how: [
                'Nhận ra câu đề xuất theo nội dung HIỆN TẠI: sửa trong khung thì cập nhật luôn nội dung đã lưu, nên không phải đoán khớp chỗ trống.',
                'Mở trang thì `prunePending` bỏ các câu không còn trong bản nháp.'
              ]
            }),
            component('Thao tác sửa bản nháp', 'features/TailoredCv/draftOps.ts', {
              symbols: ['insertBullet', 'findPlaceholders'],
              does: 'Hàm thuần sửa bản nháp: chèn một gạch đầu dòng vào kinh nghiệm / dự án đích, và tìm các ô `[...]` còn chưa điền.',
              how: [
                '`insertBullet`: thêm câu vào mục đích; mục đó đã bị xoá thì chèn vào mục đầu tiên.',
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
