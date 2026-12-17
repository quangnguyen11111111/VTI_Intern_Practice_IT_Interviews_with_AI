// Tác dụng: Luồng "Sinh câu hỏi cho phiên" trên sơ đồ: worker nền lấy lệnh từ Outbox, chọn câu hỏi (ngân hàng
//   câu hỏi + AI cá nhân hoá / dự phòng), lưu câu hỏi, chuyển phiên sang IN_PROGRESS và báo client qua SSE.
import { FeatureFlowSpec } from '../../flow-types';
import { ai, component, controller, domain, group, hook, infra, job, model, repository, route, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'question-generation',
  title: 'Sinh câu hỏi cho phiên',
  group: 'INTERVIEW',
  summary:
    'Phần chạy NỀN sau khi client gửi lệnh generate (xem "Chuẩn bị & tạo phiên"). Một worker lấy lệnh từ hàng đợi Outbox, chọn câu hỏi chủ yếu từ ngân hàng câu hỏi theo kỹ năng của JD / CV (AI chỉ cá nhân hoá vài câu hoặc dự phòng khi thiếu câu), lưu vào DB, chuyển phiên sang IN_PROGRESS rồi báo trình duyệt qua SSE. Phiên hội thoại (ADAPTIVE) chỉ chuẩn bị kế hoạch 5 chủ đề và câu đầu tiên.',
  children: [
    infra('Lấy sự kiện Outbox', 'infrastructure/jobs/OutboxDispatcher.ts', {
      symbols: ['dispatchOnce'],
      does: 'Vòng lặp chạy mỗi giây: "nhận khoá" các sự kiện Outbox đang chờ rồi đẩy thành job Agenda; sự kiện bị treo quá hạn khoá thì lấy lại.',
      how: [
        'Mỗi lượt xử lý tối đa một lô (20) sự kiện; trước đó khôi phục các sự kiện bị kẹt giữa chừng.',
        'Nhận khoá nguyên tử bằng `findOneAndUpdate`: chỉ sự kiện PENDING, hoặc LEASED đã hết hạn khoá (30 giây), mới được lấy; đặt `LEASED` + `leaseToken` + tăng `attempts`.',
        'Đẩy sang Agenda; thành công thì đánh dấu đã phát, lỗi thì hẹn lần sau (tối đa 10 lần).'
      ],
      note: 'Nhờ "khoá có hạn" (lease), chạy nhiều server cùng lúc vẫn không xử lý một sự kiện hai lần; server chết giữa chừng thì sự kiện tự được lấy lại.',
      children: [
        infra('Đẩy job GENERATE_QUESTIONS', 'infrastructure/jobs/AgendaJobScheduler.ts', {
          symbols: ['enqueue'],
          does: 'Tạo một job Agenda (lưu trong MongoDB) tên `GENERATE_QUESTIONS` với dữ liệu tối thiểu (id thao tác), kèm `requestId` để lần theo log.',
          note: 'Chưa đăng ký handler cho tên job thì báo lỗi ngay, tránh job "mồ côi".',
          children: [
            job('Job handler', 'domain/jobs/handlers/GenerateQuestionJobHandler.ts', {
              symbols: ['handle'],
              does: 'Agenda gọi hàm này khi tới lượt job: kiểm payload chỉ có `operationId`, rồi giao cho `InterviewOperationProcessor`.',
              children: [
                service('Worker xử lý operation', 'services/interview/InterviewOperationProcessor.ts', {
                  symbols: ['process'],
                  does: 'Nhận khoá một thao tác GENERATE_QUESTIONS, chọn câu hỏi, lưu kết quả; lỗi tạm thời thì thử lại với thời gian chờ tăng dần.',
                  how: [
                    'Nhận khoá `OperationRecord` (PENDING, hoặc PROCESSING đã hết hạn khoá 180 giây = tổng thời gian gọi AI + 30 giây), đặt PROCESSING, tăng `attempts`.',
                    'Gọi `selectForSession`; với phiên ADAPTIVE yêu cầu có kế hoạch (`slots`) và lấy sẵn câu hỏi nối tiếp của câu 1 nếu câu đó từ ngân hàng.',
                    'Ghi lượng token AI đã dùng vào `ProviderUsageAttempt`, rồi `commitGeneratedQuestions`.',
                    'Lỗi có thể thử lại và chưa quá 3 lần → hẹn lại sau (lũy thừa 2 + ngẫu nhiên). Hết lượt / lỗi vĩnh viễn → thao tác và phiên thành FAILED, trả lại suất quota (sổ `UserQuotaLedger` và **hoàn lượt quota phỏng vấn ngày**: lượt → `REFUNDED`, `used − 1`, cùng transaction), phát `STATE_CHANGED`.'
                  ],
                  children: [
                    service('Điểm vào chọn câu hỏi', 'services/selection/QuestionSelectionService.ts', {
                      symbols: ['selectForSession'],
                      does: 'Quyết định bộ câu hỏi cho phiên. Phiên có JD + CV giao cho `JdCvSessionSelector`; phiên thủ công tự chọn theo vị trí / cấp độ / công nghệ.',
                      how: [
                        'Đọc ngữ cảnh qua `SelectionDataLoader` (kỹ năng JD / CV, lỗ hổng, câu đã hỏi gần đây).',
                        'Có `fitAssessmentId` → nhánh "Phiên có JD + CV".',
                        'Không có → nhánh "Phiên thủ công": lọc ngân hàng theo blueprint, nếu thiếu câu thì lần lượt nới: độ khó ±2 → câu dựng từ CV (0 token) → vị trí / cấp độ lân cận → AI sinh câu (nếu cầu dao AI cho phép) → cảnh báo admin và giảm số câu.'
                      ],
                      note: 'Số câu chính lấy từ `QUESTION_COUNT`, không viết số cứng. Blueprint seed 8 câu cũng bị ép về số này.',
                      children: [
                        service('Đọc ngữ cảnh JD / CV / Fit', 'services/selection/SelectionDataLoader.ts', {
                          symbols: ['loadClassificationContext', 'buildRecencyMap', 'loadClaimHistory'],
                          does: 'Chỉ ĐỌC dữ liệu cho việc chọn câu: kỹ năng JD đòi hỏi, kỹ năng CV có, lỗ hổng từ báo cáo Fit, và câu nào người dùng mới được hỏi gần đây.',
                          how: [
                            '`loadClassificationContext`: từ báo cáo Fit lấy CV và JD, gom kỹ năng JD (kèm yêu cầu quan trọng nhất của mỗi kỹ năng), kỹ năng CV, mức thiếu hụt.',
                            '`buildRecencyMap`: xem vài phiên gần nhất của người dùng, câu ngân hàng nào đã hỏi thì bị phạt điểm để tránh hỏi lại.'
                          ],
                          children: [
                            service('Áp bản CV đã sửa', 'services/selection/edited-cv.ts', {
                              symbols: ['loadEditedCv', 'applyEditedCv', 'pickClaimToVerify'],
                              does: 'Người dùng đã sửa "CV theo JD" thì phỏng vấn theo bản đó: áp phần đã sửa lên hồ sơ CV gốc, không gọi AI.',
                              how: [
                                'So bản đã lưu với bản nháp đầu hệ thống tự dựng; giống hệt thì dùng hồ sơ gốc.',
                                'Kỹ năng bị xoá khỏi CV thì bớt, kỹ năng mới ghi thì thêm; mục bị xoá không được hỏi nữa.',
                                'Câu mới viết có nhắc kỹ năng JD được chọn để hỏi kiểm chứng, ưu tiên kỹ năng CV gốc chưa có.',
                                'Luyện nhiều buổi thì luân phiên: câu chưa hỏi trước, rồi câu hỏi lâu nhất, không lặp câu của buổi ngay trước (MATCH-5).'
                              ],
                              note: 'Câu còn ô `[...]` chưa điền bị bỏ qua: đó chưa phải lời khẳng định của ứng viên.'
                            })
                          ]
                        }),
                        group(
                          'Phiên có JD + CV',
                          [
                            service('Bộ chọn JD + CV', 'services/selection/JdCvSessionSelector.ts', {
                              symbols: ['select'],
                              does: 'Lập kế hoạch 5 giai đoạn, lấy câu kỹ thuật từ ngân hàng theo kỹ năng JD, nhờ AI viết các câu mở đầu / dự án CV / tình huống trong MỘT lần gọi.',
                              how: [
                                'Chọn độ khó gốc: CALIBRATED theo thâm niên trong CV, các chế độ khác theo thâm niên JD, không có thì theo cấp độ (mặc định 3).',
                                'Kỹ năng "lỗ hổng" = kỹ năng JD mà CV không có hoặc báo cáo Fit cho là thiếu.',
                                'Câu kỹ thuật: lọc ngân hàng theo kỹ năng JD, ưu tiên kỹ năng yếu của người dùng.',
                                'Ô "đào sâu CV": ưu tiên câu người dùng vừa viết thêm trong CV theo JD, không có thì dự án nổi bật.',
                                'Câu cá nhân hoá: gọi AI một lần cho mọi ô; AI lỗi thì dùng câu mẫu dựng từ CV (0 token).'
                              ],
                              children: [
                                service('Kế hoạch 5 giai đoạn', 'services/selection/InterviewPlanBuilder.ts', {
                                  symbols: ['buildInterviewPlan'],
                                  does: 'Hàm thuần dựng khung 5 câu: mở đầu (dễ hơn 1 bậc) → đào sâu dự án CV → 2 câu kỹ thuật theo JD → tình huống (khó hơn 1 bậc).',
                                  how: [
                                    'Mỗi ô ghi giai đoạn, cách lấp (`BANK` = ngân hàng, `PERSONALIZED` = AI viết), nguồn mục tiêu và độ khó mục tiêu.',
                                    'CV không có dự án / kinh nghiệm thì ô "đào sâu CV" thành câu kỹ thuật kiểm chứng kỹ năng CV tự nhận.',
                                    'Có kỹ năng lỗ hổng thì các ô kỹ thuật / tình huống ưu tiên dò lỗ hổng (`PROBE_GAP`).'
                                  ]
                                }),
                                repository('Câu hỏi đã công bố', 'repositories/question-bank-item.repository.ts', {
                                  symbols: ['findPublishedCandidates'],
                                  does: 'Lấy các câu PUBLISHED trong ngân hàng khớp bộ lọc (vị trí, cấp độ, công nghệ, kỹ năng, loại câu).'
                                }),
                                service('Ưu tiên kỹ năng yếu của user', 'services/selection/UserSkillProfileService.ts', {
                                  symbols: ['UserSkillProfileService'],
                                  does: 'Tính điểm trung bình của người dùng theo từng kỹ năng qua các phiên trước; kỹ năng điểm thấp được ưu tiên hỏi lại.'
                                }),
                                ai('AI cá nhân hoá câu hỏi', 'services/ai/interview-personalize-prompt.ts', {
                                  symbols: ['personalizeQuestionsSafely', 'INTERVIEW_PERSONALIZE_PROMPT_VERSION'],
                                  does: 'Gửi tóm tắt JD + CV và danh sách ô cần viết cho AI, nhận lại câu hỏi bám đúng dự án / vị trí của người dùng, kiểm tra JSON trước khi dùng.',
                                  how: [
                                    'Dựng prompt `interviewPersonalizePrompt`, gọi `provider.extractDocument("INTERVIEW_PERSONALIZE", …)`.',
                                    '`validatePersonalizedQuestions` bắt AI trả đúng các ô đã yêu cầu và đúng loại câu cho phép.'
                                  ],
                                  note: 'Sửa prompt thì tăng `INTERVIEW_PERSONALIZE_PROMPT_VERSION` (hiện `IPERS-v1`).'
                                }),
                                service('Câu mẫu từ CV khi AI lỗi (0 token)', 'services/selection/CvGroundedQuestionBuilder.ts', {
                                  symbols: ['CvGroundedQuestionBuilder'],
                                  does: 'Khi AI không dùng được: tự ghép câu hỏi từ dự án / kinh nghiệm trong CV theo mẫu có sẵn, không tốn token.',
                                  how: [
                                    'Ưu tiên nguồn giàu ngữ cảnh: dự án nổi bật AI đã rút ra, rồi dự án, rồi kinh nghiệm có gắn kỹ năng.',
                                    'Điền tên dự án / kỹ năng vào câu mẫu theo giai đoạn (mở đầu, đào sâu, tình huống).'
                                  ]
                                })
                              ]
                            })
                          ],
                          { does: 'Nhánh dùng khi phiên được tạo từ báo cáo Fit (có `fitAssessmentId`).' }
                        ),
                        group(
                          'Phiên thủ công',
                          [
                            repository('Blueprint theo vị trí + cấp độ', 'repositories/interview-blueprint.repository.ts', {
                              symbols: ['findPublishedForRoleLevel'],
                              does: 'Lấy "khung đề" (blueprint) đang công bố cho cặp vị trí + cấp độ: mỗi ô yêu cầu loại câu, độ khó, độ phủ công nghệ.'
                            }),
                            service('Chấm & xếp hạng ứng viên câu hỏi', 'services/selection/SelectionEngine.ts', {
                              symbols: ['computeScoredCandidates', 'attemptFillSlots'],
                              does: 'Chấm điểm từng câu trong ngân hàng rồi lấp từng ô của blueprint bằng câu điểm cao nhất còn hợp lệ.',
                              how: [
                                'Điểm câu = trọng số × (khớp kỹ năng yếu + chất lượng câu + tầm quan trọng yêu cầu + mức lỗ hổng) − phạt câu mới hỏi gần đây.',
                                '`attemptFillSlots`: với mỗi ô chỉ xét câu chưa chọn, độ khó trong khoảng cho phép, đúng loại (nếu bắt buộc), không dồn quá nhiều câu cùng một kỹ năng.',
                                'Thiếu câu thì chạy lại với ràng buộc nới dần (4 pha).'
                              ]
                            }),
                            ai('AI sinh câu (dự phòng)', 'services/ai/prompt-security.ts', {
                              symbols: ['generateThroughBoundary'],
                              does: 'Tầng dự phòng cuối: nhờ AI sinh câu hỏi khi ngân hàng không đủ, đi qua lớp bảo vệ prompt và kiểm tra JSON.',
                              note: 'Chỉ gọi khi cầu dao AI còn đóng (AI đang sống). Câu AI sinh được đánh dấu nguồn `AI_DRAFT`.'
                            })
                          ],
                          { does: 'Nhánh dùng khi phiên tạo bằng tab thủ công (không có JD / CV).' }
                        ),
                        service('Cầu dao AI', 'services/ai/AiAvailabilityService.ts', {
                          symbols: ['isAvailable', 'recordFailure', 'recordSuccess'],
                          does: 'Ngắt tạm việc gọi AI cho từng loại thao tác khi AI lỗi liên tục, để hệ thống chuyển ngay sang câu dự phòng thay vì chờ lỗi.',
                          how: [
                            'Lỗi liên tiếp 3 lần → OPEN (ngừng gọi) trong 2 phút.',
                            'Hết 2 phút → HALF_OPEN: cho thử một lần; thành công → CLOSED (bình thường), lỗi → OPEN lại.',
                            'Trạng thái lưu trong `AiSettings.providerCircuitState`, nên mọi server dùng chung.'
                          ]
                        })
                      ]
                    }),
                    service('Lưu câu hỏi, dựng hội thoại', 'services/interview/InterviewOperationProcessor.ts', {
                      symbols: ['commitGeneratedQuestions'],
                      does: 'Trong một transaction: lưu câu hỏi, chuyển phiên GENERATING → IN_PROGRESS, đánh dấu thao tác COMPLETED và chốt suất quota.',
                      how: [
                        'Kiểm tra mình còn giữ khoá thao tác (`leaseToken`); mất khoá thì bỏ, không ghi đè.',
                        'Phiên ADAPTIVE: chỉ lưu câu 1 (kèm lời chào và câu nối tiếp), các chủ đề còn lại nằm trong `conversation.plan`.',
                        'Phiên kiểu bài thi: lưu đủ `QUESTION_COUNT` câu.',
                        'Ghi lượng token đã dùng vào sổ quota (`RESERVED` → `SETTLED`).'
                      ],
                      children: [
                        service('Trạng thái hội thoại ban đầu', 'services/conversation/conversation-builder.ts', {
                          symbols: ['buildInitialConversation', 'toQuestionDoc'],
                          does: 'Dựng "bộ nhớ" của buổi hội thoại: kế hoạch 5 chủ đề, câu đang hỏi, đã hỏi bao nhiêu câu chính / câu nối tiếp.',
                          how: [
                            '`buildInitialConversation`: mỗi ô kế hoạch giữ giai đoạn, độ khó, bản nháp câu; câu 1 đánh dấu đã hỏi (`mainAsked = 1`).',
                            '`toQuestionDoc`: đổi câu đã chọn thành document `InterviewQuestion` (độ khó 1–5, ý chính cần có, nguồn gốc).'
                          ]
                        }),
                        model('Câu hỏi của phiên', 'models/interview-question.model.ts', {
                          symbols: ['InterviewQuestionModel'],
                          does: 'Collection `InterviewQuestion`: nội dung, thứ tự, độ khó, ý chính mong đợi, nguồn (ngân hàng / CV / AI), loại (MAIN / FOLLOW_UP / CLOSING), câu trả lời, điểm.'
                        }),
                        domain('Hằng số số câu', 'domain/interview/constants.ts', {
                          symbols: ['QUESTION_COUNT'],
                          does: 'Nơi DUY NHẤT khai báo số câu: `QUESTION_COUNT = 5`; phiên hội thoại có 5 câu chính, tối đa 3 câu nối tiếp, tối đa 2 lần AI dò thêm.',
                          note: 'Prompt, schema, validator, worker đều import hằng số này; viết số 5 cứng ở chỗ khác sẽ làm lệch và hỏng phiên.'
                        })
                      ]
                    }),
                    infra('Phát STATE_CHANGED', 'infrastructure/events/InterviewEventBus.ts', {
                      symbols: ['InterviewEventBus'],
                      does: 'Bộ phát sự kiện trong bộ nhớ (Node `EventEmitter`): worker phát `STATE_CHANGED`, các kết nối SSE đang mở nhận được và đẩy xuống trình duyệt.',
                      note: 'Chỉ hoạt động trong cùng một tiến trình server; client có polling dự phòng nên vẫn cập nhật được nếu sự kiện không tới.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    }),
    group(
      'Client chờ câu hỏi',
      [
        route('interview.route.ts', '/interviews', 'GET', '/:id/stream', {
          does: 'Kết nối SSE (Server-Sent Events) giữ mở để server chủ động báo khi trạng thái phiên thay đổi.',
          children: [
            controller('Luồng SSE', 'controllers/interview.controller.ts', {
              symbols: ['streamStatus'],
              does: 'Kiểm tra quyền xem phiên, mở luồng `text/event-stream`, gửi ngay trạng thái hiện tại, rồi đẩy `{status, version}` mỗi khi có `STATE_CHANGED` của phiên này.',
              how: [
                'Kiểm tra chủ sở hữu TRƯỚC khi gửi header (lỗi còn trả được mã HTTP bình thường).',
                'Mỗi sự kiện có dạng `event: session.status`, `id: <version>`, `data: {...}`.',
                'Client ngắt kết nối thì huỷ đăng ký khỏi event bus.'
              ]
            })
          ]
        }),
        hook('Đọc SSE bằng fetch stream', 'features/InterviewRoom/hooks/useInterviewSSE.ts', {
          symbols: ['useInterviewSSE', 'parseStatusEvent'],
          does: 'Đọc luồng SSE bằng `fetch` (để gắn được token đăng nhập), chỉ nhận sự kiện có version mới hơn, tự kết nối lại và có polling dự phòng.',
          how: [
            'Dùng `fetch` + đọc stream thay vì `EventSource` vì `EventSource` không gửi được header `Authorization`.',
            '`parseStatusEvent` tách dòng `data:` của mỗi khối sự kiện thành `{status, version}`.',
            'Bỏ sự kiện có version ≤ version đã biết (đến trễ / trùng). Mất kết nối thì thử lại; song song hỏi lại định kỳ.'
          ]
        }),
        component('Màn hình chờ', 'features/InterviewRoom/components/InterviewLoadingScreen.tsx', {
          symbols: ['InterviewLoadingScreen'],
          does: 'Màn hình "Hệ thống AI đang chuẩn bị…" với dòng chữ đổi liên tục và đồng hồ đếm giây trong lúc chờ sinh câu hỏi (hoặc chấm điểm).'
        })
      ],
      { does: 'Trong lúc worker chạy, trình duyệt hiện màn hình chờ và lắng nghe server báo xong.' }
    )
  ]
};
