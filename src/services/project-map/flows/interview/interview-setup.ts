// Tác dụng: Luồng "Chuẩn bị & tạo phiên phỏng vấn" trên sơ đồ: trang /setup "Trải nghiệm phỏng vấn" (stepper JD → CV
//   → chế độ hoặc tab thủ công), tạo phiên PENDING, rồi vào phòng phỏng vấn và gửi lệnh sinh câu hỏi có chống trùng.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, group, hook, middleware, model, page, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'interview-setup',
  title: 'Chuẩn bị & tạo phiên phỏng vấn',
  group: 'INTERVIEW',
  summary:
    'Trang /setup (menu "Trải nghiệm phỏng vấn") là nơi bắt đầu một buổi phỏng vấn. Cách chính: đi 3 bước JD → CV → chọn chế độ luyện tập (Fit được tính ngầm để chọn câu hỏi, không hiện báo cáo; báo cáo nằm ở "Đối chiếu CV & JD"); cách phụ: tab thủ công tự chọn vị trí / cấp độ / công nghệ. Bấm bắt đầu thì server tạo phiên ở trạng thái PENDING, trình duyệt chuyển sang phòng phỏng vấn và gửi lệnh sinh câu hỏi.',
  children: [
    page('Trang /setup', 'pages/InterviewSetupPage.tsx', {
      symbols: ['InterviewSetupPage'],
      does: 'Khung trang /setup (breadcrumb, tiêu đề) chứa form chuẩn bị phỏng vấn.',
      children: [
        component('Chọn cách bắt đầu', 'features/InterviewSetup/InterviewSetupForm.tsx', {
          symbols: ['InterviewSetupForm'],
          does: 'Chuyển giữa hai cách bắt đầu: stepper "từ JD + CV" (mặc định) và "thủ công" (tự chọn vị trí, cấp độ, công nghệ).',
          how: [
            'Giữ biến `view` = `STEPPER` hoặc `MANUAL`.',
            'Stepper dùng `useFitFlow`; tab thủ công dùng `useInterviewSetup`.',
            'Đến từ nút "Luyện phỏng vấn" ở /fit/:id (`/setup?fit=<id>`, MATCH-3): vào thẳng bước 3 với JD + CV đó, hiện khung tên JD / CV kèm "Chọn JD / CV khác" và "Quay lại sửa CV".'
          ],
          children: [
            component('Thanh các bước', 'features/InterviewSetup/components/StepIndicator.tsx', {
              symbols: ['StepIndicator'],
              does: 'Vẽ 3 bước Tải JD → Tải CV → Chọn chế độ & bắt đầu; dùng chung với stepper của /fit.'
            }),
            hook('Stepper JD → CV → mode', 'features/InterviewSetup/useFitFlow.ts', {
              symbols: ['useFitFlow'],
              does: 'Giữ trạng thái của cả stepper: đang ở bước nào, JD / CV / kết quả Fit đang dùng, chế độ đã chọn, và các hàm chuyển bước.',
              note: 'Bước 1–2 xem ở chức năng "Tải & bóc tách JD / CV". 08/12/2026: bỏ bước báo cáo Fit và công tắc bật/tắt báo cáo khỏi trang này.'
            })
          ]
        })
      ]
    }),
    group(
      'Bước 3: chọn chế độ & bắt đầu (JD + CV)',
      [
        component('Bước 3', 'features/InterviewSetup/steps/Step3ModeAndStart.tsx', {
          symbols: ['Step3ModeAndStart'],
          does: 'Bước cuối của stepper: tự điền sẵn vị trí / cấp độ / công nghệ đoán từ JD + CV, cho chọn chế độ luyện tập, rồi tạo phiên và vào phòng.',
          how: [
            'Gọi `fetchSetupSuggestion(fitAssessmentId)` để điền sẵn form; người dùng vẫn sửa được.',
            'Hiện `ModeSelector`, đánh dấu chế độ mà báo cáo Fit gợi ý.',
            'Bấm bắt đầu: gọi `setupInterview({ …, fitAssessmentId, mode, skipFitReport: true })` rồi chuyển tới `/interview/<id phiên>`. `skipFitReport` luôn bật vì trang này không hiện báo cáo nên không có bước "đã đọc".'
          ],
          children: [
            component('Chọn chế độ luyện tập', 'features/InterviewSetup/ModeSelector.tsx', {
              symbols: ['ModeSelector'],
              does: 'Ba lựa chọn: TARGET (bám sát JD), CALIBRATED (về đúng trình độ hiện tại khi JD cao hơn sức), GAP_FOCUSED (xoáy vào phần còn thiếu).',
              note: 'Chế độ ảnh hưởng tới cách hệ thống chọn câu hỏi và độ khó (xem chức năng "Sinh câu hỏi cho phiên").'
            }),
            apiClient('Gợi ý cấu hình từ Fit', 'services/api/interviewApi.ts', {
              symbols: ['fetchSetupSuggestion'],
              does: 'Gọi GET /interviews/setup-suggestion?fitAssessmentId=…; lỗi thì trả `null` để form vẫn dùng được.',
              children: [
                route('interview.route.ts', '/interviews', 'GET', '/setup-suggestion', {
                  does: 'Cửa vào lấy gợi ý cấu hình phiên từ một báo cáo Fit.',
                  children: [
                    controller('Gợi ý cấu hình', 'controllers/interview.controller.ts', {
                      symbols: ['getSetupSuggestion'],
                      does: 'Đọc `fitAssessmentId` từ query, gọi `setupSuggestionService.suggest` và trả kết quả.',
                      children: [
                        service('Đoán vị trí / cấp độ / công nghệ / mode', 'services/selection/InterviewSetupSuggestionService.ts', {
                          symbols: ['suggest', 'guessRoleCode', 'resolveTechnologyIds', 'techIdsBySkill'],
                          does: 'Từ báo cáo Fit + JD + CV, đoán vị trí công việc, cấp độ, danh sách công nghệ và chế độ luyện tập phù hợp.',
                          how: [
                            'Báo cáo phải thuộc người dùng, không thì 404.',
                            'Vị trí: dùng `roleId` của JD nếu có; không thì `guessRoleCode` dò từ khoá trong tên vị trí, nhãn JD, lĩnh vực / chức danh trong CV.',
                            'Cấp độ: theo `levelId` của JD, không thì theo độ thâm niên AI rút ra từ JD hoặc CV.',
                            'Công nghệ: lấy kỹ năng trong JD, MUST trước rồi NICE, PLUS (cùng mức thì trọng số cao trước).',
                            'Đổi kỹ năng sang công nghệ của vị trí đó (0 token): `technologyId` của kỹ năng nếu có, không thì kỹ năng có `code` trùng `code` của Technology, không thì theo `code` của kỹ năng cha (React Hooks → React). Thêm công nghệ có tên trong tóm tắt JD do AI rút ra (nếu có).',
                            'Đối chiếu với CV (TECH-2): công nghệ CV có = công nghệ của từng kỹ năng CV và của kỹ năng cha (CV có Next.js thì tính cả React) + tên trong tóm tắt CV. Công nghệ CV đã có xếp trước, công nghệ CV còn thiếu xếp sau rồi cắt còn 10; trả thêm `missingInCvTechnologyIds` để bước 3 ghi nhãn "CV chưa có". Không thêm công nghệ chỉ có trong CV.',
                            'Đã sửa "CV theo JD" thì xét bản đã sửa (`loadEditedCv`) và trả `usesEditedCv` để bước 3 báo cho người dùng (MATCH-4).'
                          ],
                          note: 'F-20.3: trước đây chỉ khớp được qua `technologyId` (seed chưa đặt cho node nào) hoặc tóm tắt AI, nên JD bóc tách bằng LEXICAL không có công nghệ nào và nút "Bắt đầu" bị khoá.'
                        })
                      ]
                    })
                  ]
                })
              ]
            }),
            apiClient('Tạo phiên', 'services/api/interviewApi.ts', {
              symbols: ['setupInterview'],
              does: 'Gửi POST /interviews với cấu hình phiên; tự thêm `strategy: "ADAPTIVE"` (phỏng vấn hội thoại theo lượt) nếu không ghi khác.',
              children: [
                route('interview.route.ts', '/interviews', 'POST', '/', {
                  does: 'Cửa vào tạo phiên: kiểm tra body → đăng nhập → vai trò → giới hạn tần suất tạo phiên → controller.',
                  children: [
                    validator('Kiểm tra cấu hình phiên', 'validators/interview.validator.ts', {
                      symbols: ['interviewCreateSchema'],
                      does: 'Kiểm tra các trường: vị trí, cấp độ, công nghệ, ngôn ngữ, số giây mỗi câu, chiến lược, id báo cáo Fit, chế độ, `skipFitReport`.'
                    }),
                    controller('Tạo phiên', 'controllers/interview.controller.ts', {
                      symbols: ['createSession'],
                      does: 'Lấy các trường cấu hình từ body, gọi `interviewService.createInterviewSession` và trả 201 kèm phiên vừa tạo.',
                      children: [
                        service('Tạo InterviewSession (PENDING)', 'services/interview/InterviewService.ts', {
                          symbols: ['createInterviewSession', 'assertFitAssessmentAcknowledged', 'validateSetupTaxonomy', 'toJdSnapshot'],
                          does: 'Kiểm tra cấu hình hợp lệ rồi tạo bản ghi phiên ở trạng thái PENDING (chưa có câu hỏi).',
                          how: [
                            'Có `fitAssessmentId`: `assertFitAssessmentAcknowledged` kiểm tra báo cáo thuộc người dùng và đã được xác nhận đọc (trừ khi `skipFitReport`), lấy chế độ gợi ý nếu người dùng không chọn.',
                            '4.5: chụp yêu cầu JD (chức danh, cấp độ, ≤ 15 kỹ năng bắt buộc; `toJdSnapshot` cắt độ dài, bỏ dòng có thông tin liên hệ) vào `setupData.jdSnapshot` để kết quả luôn truy vết về đúng JD đã dùng.',
                            'Không có JD dạng chữ: `validateSetupTaxonomy` kiểm tra vị trí, cấp độ, công nghệ tồn tại và đang hoạt động (sai → 400).',
                            'Làm sạch dữ liệu cấu hình rồi lưu phiên mới (PENDING, version 0) và trả về.'
                          ],
                          note: 'Từ M1 (25/11/2026) file này chỉ còn tạo phiên, xem phiên, lịch sử, thống kê; sinh câu / nộp bài / lưu nháp nằm ở `InterviewWorkflowService` (Outbox).'
                        }),
                        model('Phiên phỏng vấn', 'models/interview-session.model.ts', {
                          symbols: ['InterviewSessionModel'],
                          does: 'Collection `InterviewSession`: trạng thái (PENDING → … → COMPLETED), `version` (khoá lạc quan), cấu hình, câu hỏi, trạng thái hội thoại, kết quả.'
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
      { does: 'Cách chính để bắt đầu: dùng JD + CV + báo cáo Fit, chọn chế độ rồi tạo phiên.' }
    ),
    group(
      'Tab thủ công',
      [
        component('Tab thủ công', 'features/InterviewSetup/components/ManualSetupTab.tsx', {
          symbols: ['ManualSetupTab'],
          does: 'Form tự chọn vị trí, cấp độ và các công nghệ (không cần JD / CV), rồi bấm bắt đầu.',
          note: 'Ngân hàng câu hỏi chỉ có cho 3 vị trí (Frontend / Backend / Tester-QA); vị trí khác chỉ dùng được cách thủ công.',
          children: [
            hook('Tải danh mục, tạo phiên', 'features/InterviewSetup/useInterviewSetup.ts', {
              symbols: ['useInterviewSetup'],
              does: 'Tải danh mục vị trí / cấp độ / công nghệ cho các ô chọn, gửi form tạo phiên rồi chuyển vào phòng phỏng vấn.',
              children: [
                apiClient('Danh mục vị trí / cấp độ / công nghệ', 'services/api/interviewApi.ts', {
                  symbols: ['fetchRoles', 'fetchLevels', 'fetchTechnologies'],
                  does: 'Lấy danh sách vị trí, cấp độ và công nghệ (lọc theo vị trí nếu có); lỗi thì trả mảng rỗng.',
                  note: 'Các API /roles, /levels, /technologies thuộc chức năng "Admin: vị trí / cấp độ / công nghệ".'
                }),
                apiClient('Tạo phiên từ file JD (MANUAL)', 'services/api/interviewApi.ts', {
                  symbols: ['uploadJdInterview'],
                  does: 'Cách cũ: gửi thẳng file JD (multipart) lên POST /interviews/generate-from-jd để tạo phiên, không qua bóc tách và báo cáo Fit.',
                  children: [
                    route('interview.route.ts', '/interviews', 'POST', '/generate-from-jd', {
                      does: 'Cửa vào tạo phiên từ file JD: đăng nhập → vai trò → nhận file → kiểm chữ ký file → kiểm tra body → controller.',
                      children: [
                        middleware('Kiểm chữ ký file (magic bytes)', 'middlewares/upload.middleware.ts', {
                          symbols: ['verifyDocumentSignature'],
                          does: 'File đổi đuôi (byte đầu không phải PDF / DOCX thật) → 415 `FILE_SIGNATURE_MISMATCH`, như ở /intake.'
                        }),
                        controller('Tạo phiên từ JD', 'controllers/interview.controller.ts', {
                          symbols: ['createSessionFromJD'],
                          does: 'Bắt buộc có file; gọi service tạo phiên từ nội dung file, xong thì xoá trắng buffer file khỏi bộ nhớ.',
                          children: [
                            service('Tạo phiên', 'services/interview/InterviewService.ts', {
                              symbols: ['createInterviewSessionFromJD'],
                              does: 'Đọc chữ từ file JD, chặn file không phải JD / là CV bằng `ParseQualityGuard` (422), rút gọn rồi tạo phiên với `jdText` đó.'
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
        })
      ],
      { does: 'Cách phụ để bắt đầu: tự chọn vị trí / cấp độ / công nghệ, không cần JD và CV.' }
    ),
    group(
      'Vào phòng → yêu cầu sinh câu hỏi',
      [
        hook('Tải phiên, gọi generate khi PENDING', 'features/InterviewRoom/hooks/useInterviewSession.ts', {
          symbols: ['useInterviewSession'],
          does: 'Ở phòng phỏng vấn: tải phiên; nếu còn PENDING thì gửi lệnh sinh câu hỏi, rồi chờ (qua SSE và hỏi lại định kỳ) tới khi có câu hỏi.',
          how: [
            'Gọi `fetchInterviewSession(sessionId)`; trạng thái PENDING → gọi `generateQuestions`.',
            'Mở kết nối SSE (`useInterviewSSE`) để nhận thông báo đổi trạng thái; song song có polling để không bị kẹt nếu SSE rớt.',
            'Khi phiên sang IN_PROGRESS thì hiện câu hỏi.'
          ],
          children: [
            apiClient('Gửi lệnh generate (có Idempotency-Key)', 'services/api/interviewApi.ts', {
              symbols: ['generateQuestions'],
              does: 'Gửi POST /interviews/:id/generate kèm header `Idempotency-Key`, khoá này được giữ trong sessionStorage nên gửi lại không bị sinh trùng.',
              how: [
                '`operationKey(sessionId, "generate")` tạo khoá ngẫu nhiên một lần rồi lưu vào sessionStorage.',
                'Tải lại trang / bấm lại thì dùng lại khoá cũ → server nhận ra là cùng một yêu cầu.'
              ],
              children: [
                route('interview.route.ts', '/interviews', 'POST', '/:id/generate', {
                  does: 'Cửa vào lệnh sinh câu hỏi: đăng nhập → vai trò → đúng chủ phiên → kiểm tra request → giới hạn gọi AI → hạn mức phiên / ngày → controller.',
                  children: [
                    middleware('Chỉ chủ phiên', 'middlewares/ownership.middleware.ts', {
                      symbols: ['requireOwnership'],
                      does: 'Tra phiên trong DB, so chủ sở hữu với người gọi; không phải của mình thì trả 404 (không tiết lộ phiên có tồn tại).',
                      how: [
                        'Kiểm tra lại tài khoản không bị khoá / không hoạt động.',
                        'Hàm `resolveOwner` chạy phía server lấy `ownerId` của tài nguyên theo `req.params.id`.',
                        'Khớp thì gắn tài nguyên vào `req` cho controller dùng, khỏi đọc DB lần nữa.'
                      ]
                    }),
                    middleware('Hạn mức phiên / ngày', 'middlewares/interview-quota.middleware.ts', {
                      symbols: ['InterviewQuotaMiddleware'],
                      does: 'Giới hạn số phiên mỗi người được sinh câu hỏi mỗi ngày (env `DAILY_INTERVIEW_QUOTA`), theo kiểu giữ chỗ → chốt / trả lại.',
                      how: [
                        'Trước controller: `reserve` một suất trong ngày; hết suất thì chặn luôn.',
                        'Request đã giữ / đã dùng suất trước đó (gửi lại cùng khoá) thì không trừ thêm.',
                        'Khi response kết thúc: thành công (2xx) → `commit` suất; lỗi hoặc ngắt kết nối → `release` trả lại suất.'
                      ]
                    }),
                    controller('Nhận lệnh generate', 'controllers/interview.controller.ts', {
                      symbols: ['generateQuestions'],
                      does: 'Giao cho `InterviewWorkflowService` (luồng Outbox, trả 202 "đã nhận"). Thiếu `Idempotency-Key` bị validator chặn (400).',
                      note: 'Client hiện tại luôn gửi `Idempotency-Key`, nên luồng chính là Outbox. Luồng cũ giữ lại cho tương thích (ADR 003).',
                      children: [
                        service('Ghi lệnh vào transaction', 'services/interview/InterviewWorkflowService.ts', {
                          symbols: ['generateQuestions', 'findReplay'],
                          does: 'Không sinh câu hỏi ngay mà ghi "lệnh cần làm" vào DB trong một transaction; worker nền sẽ làm sau. Trả biên nhận để client theo dõi.',
                          how: [
                            'Băm khoá chống trùng và "dấu vân tay" request; `findReplay` thấy đã có thao tác cùng khoá → trả lại biên nhận cũ (khoá cũ mà nội dung khác → báo lỗi).',
                            'Trong transaction: tạo `OperationRecord`, ghi `OutboxEvent` loại sinh câu hỏi, chuyển phiên PENDING → GENERATING bằng so-và-đổi theo `version`.',
                            'Trả `OperationReceipt` (id thao tác, trạng thái) với mã 202.'
                          ],
                          note: 'Phần worker xử lý lệnh này xem ở chức năng "Sinh câu hỏi cho phiên".',
                          children: [
                            model('Thao tác nền', 'models/operation-record.model.ts', {
                              symbols: ['OperationRecordModel'],
                              does: 'Collection ghi mỗi thao tác chạy nền (sinh câu hỏi, chấm điểm): khoá chống trùng đã băm, dấu vân tay request, trạng thái, kết quả.'
                            }),
                            model('Hàng đợi Outbox', 'models/outbox-event.model.ts', {
                              symbols: ['OutboxEventModel'],
                              does: 'Collection "việc cần làm" ghi cùng transaction với thay đổi dữ liệu; `OutboxDispatcher` lấy ra xử lý, có thử lại khi lỗi.'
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
        })
      ],
      { does: 'Sau khi tạo phiên: vào phòng phỏng vấn và gửi lệnh sinh câu hỏi một cách an toàn (không trùng, có hạn mức).' }
    )
  ]
};
