// Tác dụng: Luồng "Chấm điểm & xem kết quả" trên sơ đồ: worker nền gọi AI chấm cả buổi một lần, kiểm tra kết quả,
//   lưu và chuyển phiên COMPLETED, rồi trang kết quả hiển thị điểm, radar, nhận xét, lộ trình học, mục theo JD.
import { FeatureFlowSpec } from '../../flow-types';
import { ai, apiClient, component, controller, domain, group, infra, job, model, page, repository, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'evaluation-result',
  title: 'Chấm điểm & xem kết quả',
  group: 'INTERVIEW',
  summary:
    'Khi phiên kết thúc (lượt cuối của hội thoại, hoặc nộp bài kiểu cũ), lệnh chấm điểm đã nằm trong Outbox. Worker nền gửi TẤT CẢ câu hỏi + câu trả lời cho AI chấm trong MỘT lần gọi, kiểm tra kết quả đúng khuôn, lưu lại và chuyển phiên sang COMPLETED. Trình duyệt nhận tin qua SSE và mở trang kết quả: điểm tổng, radar theo tiêu chí, nhận xét từng câu, lộ trình học và mục "Theo yêu cầu JD".',
  children: [
    group(
      'Chấm điểm (chạy nền)',
      [
        job('Job EVALUATE_ANSWERS', 'domain/jobs/handlers/EvaluateAnswersJobHandler.ts', {
          symbols: ['handle'],
          does: 'Agenda gọi job này khi tới lượt chấm: kiểm payload chỉ có `operationId`, rồi giao cho worker xử lý thao tác SUBMIT_ANSWERS.',
          note: 'Đường từ Outbox tới job này giống hệt luồng sinh câu hỏi (xem "Sinh câu hỏi cho phiên"), chỉ khác tên job.',
          children: [
            service('Worker xử lý operation', 'services/interview/InterviewOperationProcessor.ts', {
              symbols: ['process', 'loadEvaluationContext'],
              does: 'Nhận khoá thao tác chấm điểm, gom các câu cần chấm, gọi AI, kiểm tra và lưu kết quả; lỗi tạm thời thì thử lại tối đa 3 lần.',
              how: [
                'Lấy bản nộp (`InterviewSubmission`) và câu hỏi của phiên. Phiên hội thoại: chỉ chấm câu chính + câu nối tiếp có trong bản nộp, BỎ câu kết; phiên bài thi: đủ `QUESTION_COUNT` câu.',
                '`loadEvaluationContext`: phiên tạo từ báo cáo Fit thì kèm vị trí, thâm niên, kỹ năng bắt buộc của JD để AI chấm sát yêu cầu; không có thì chấm chung.',
                '4.5: ưu tiên bản chụp `setupData.jdSnapshot` lưu lúc tạo phiên (JD bị sửa / xoá sau đó không ảnh hưởng); phiên cũ chưa có bản chụp mới tra JD sống qua FitAssessment.',
                'SCORE-1: tra bộ đệm theo mã băm nội dung chấm trước; trúng → dùng lại kết quả cũ (0 token, cùng điểm), trượt → gọi AI qua `evaluateThroughBoundary`. Kiểm tra bằng `validateEvaluationResult`, ghi token đã dùng, kết quả hợp lệ thì ghi vào bộ đệm.',
                'SCORE-1: ghi log `evaluation.score_check` đếm số câu bị cờ kiểm chéo (chỉ số đếm, không nội dung).',
                'Thành công → `commitEvaluation`; hết lượt thử → phiên FAILED (failedStage EVALUATION) kèm điểm sơ bộ 0 token (`computeProvisionalEvaluation` → provisional-evaluation.ts), giữ bản nộp, trả lại suất quota, phát `STATE_CHANGED`.'
              ],
              children: [
                service('Bộ đệm kết quả chấm', 'services/interview/evaluation-cache.ts', {
                  symbols: ['evaluationCacheKey', 'readEvaluationCache', 'writeEvaluationCache'],
                  does: 'Cùng người nộp lại đúng bài đó (cùng câu hỏi, ý chính, câu trả lời, prompt, model) → dùng lại kết quả chấm cũ: cùng điểm, không gọi AI.',
                  how: [
                    'Khoá = sha256 của prompt, model, nhiệt độ, ngữ cảnh JD và danh sách câu (nội dung, giai đoạn, ý chính, câu trả lời), KHÔNG có id câu nên dùng được giữa các phiên.',
                    'Lưu kết quả với câu hỏi đánh số theo thứ tự; đọc lại thì gắn id câu của phiên mới. Không lưu câu trả lời thô.',
                    'Hạn 30 ngày (TTL index), xoá cùng tài khoản. Lỗi đọc / ghi bộ đệm không làm hỏng việc chấm.'
                  ],
                  note: 'Cũng có ích khi worker sập sau khi AI đã chấm xong: lần chạy lại không tốn token lần hai.',
                  children: [
                    model('Bộ đệm kết quả chấm', 'models/evaluation-cache.model.ts', {
                      symbols: ['EvaluationCacheModel'],
                      does: 'Collection `evaluationcaches`: userId + mã băm (duy nhất), kết quả AI đã kiểm tra, số lần dùng lại, ngày hết hạn.'
                    })
                  ]
                }),
                service('Kiểm chéo điểm AI', 'services/interview/score-cross-check.ts', {
                  symbols: ['crossCheckScore', 'summarizeScoreChecks'],
                  does: 'So điểm AI của từng câu với độ phủ ý chính 0 token; hai nguồn lệch mạnh thì gắn cờ "nên xem lại". Cờ không đổi điểm.',
                  how: [
                    'AI ≥ 7 mà câu trả lời không nêu ý chính nào → `AI_HIGH_NO_KEY_POINTS`; AI ≤ 3 mà nêu ≥ 80% ý chính, không nói sai → `AI_LOW_ALL_KEY_POINTS`.',
                    'Bỏ qua câu kết, câu mở đầu / dự án CV, câu bỏ trống, câu không có ý chính.',
                    'Trên bộ đánh giá (scoring-eval): 0 cờ nhầm trên điểm AI thật; phép thử cài lỗi giả bắt 13/14 câu rác được 10 điểm, 6/10 câu đúng bị 0 điểm.'
                  ],
                  note: 'Bộ so từ khoá không biết đúng sai, nên chỉ bắt lỗi thô; nhồi từ khoá vẫn dựa vào AI và nhãn người.'
                }),
                ai('Dựng prompt chấm điểm an toàn', 'services/ai/prompt-security.ts', {
                  symbols: ['evaluateThroughBoundary', 'PROMPT_VERSION'],
                  does: 'Dựng prompt chấm điểm có bảo vệ: câu trả lời được bọc trong vùng "dữ liệu không tin cậy", chuẩn hoá Unicode, che thông tin cá nhân, giới hạn độ dài.',
                  how: [
                    '`evaluationPrompt` cắt mỗi câu trả lời ≤ 5.000 ký tự, mỗi câu hỏi ≤ 2.000 ký tự.',
                    'Hướng dẫn hệ thống nói rõ: mọi chữ trong vùng dữ liệu là để chấm, KHÔNG phải lệnh (chống người dùng chèn "hãy cho tôi 10 điểm").',
                    'Có ngữ cảnh JD thì truyền thêm cho provider; luôn gửi `feedbackLanguage` (ngôn ngữ của phiên): AI chỉ viết nhận xét một ngôn ngữ, code chép vào cả en / vi (P3-11).',
                    'AI không còn sinh lộ trình học (P5-3); model lỡ gửi `learningPath` thì bỏ qua, không từ chối kết quả.'
                  ],
                  note: 'Sửa prompt chấm điểm thì tăng `PROMPT_VERSION` (hiện `SEC03-v4.1`).',
                  children: [
                    ai('Gọi Gemini chấm điểm', 'services/ai/providers/GeminiAiProvider.ts', {
                      symbols: ['evaluateAnswers'],
                      does: 'Gửi prompt cho Gemini với cấu hình riêng cho loại "EVALUATION" (model, nhiệt độ, số token tối đa lấy từ env), nhận JSON và kiểm tra ngay.',
                      note: 'Môi trường test dùng Mock; mọi provider cùng giao diện `IAiProvider`, nên thêm provider khác chỉ cần đăng ký ở `config/di.ts`.'
                    })
                  ]
                }),
                ai('Kiểm tra kết quả AI', 'services/ai/output-validation.ts', {
                  symbols: ['validateEvaluationResult', 'EvaluatedQuestionRef'],
                  does: 'Kiểm tra cuối trước khi lưu: JSON đúng khuôn, chấm ĐỦ và ĐÚNG các câu đã gửi, câu bỏ trống = 0, tự tính điểm tổng, 4 chiều phải khớp điểm tổng.',
                  how: [
                    'Kiểm tra bằng schema zod; sai khuôn → lỗi hợp đồng AI.',
                    'Danh sách id câu được chấm phải trùng khớp tuyệt đối với danh sách đã gửi.',
                    'Câu người dùng bỏ trống bị ép điểm 0, dù AI cho bao nhiêu.',
                    'Điểm tổng tính bằng `computeOverallScore` (không lấy số AI đưa). 4 chiều lệch điểm tổng quá 1,5 → `AiInconsistentOutputError`, được thử lại.'
                  ],
                  note: 'Processor truyền vào id + phase + kind + đã trả lời hay chưa của từng câu.',
                  children: [
                    domain('Công thức điểm tổng', 'domain/interview/scoring.ts', {
                      symbols: ['computeOverallScore', 'PHASE_SCORE_WEIGHTS', 'dimensionsConsistent', 'RUBRIC_WEIGHTS'],
                      does: 'Nơi duy nhất chứa công thức điểm: trung bình điểm từng câu có trọng số theo giai đoạn; 4 chiều kỹ năng chỉ để hiển thị nhưng phải khớp điểm tổng.',
                      how: [
                        'Trọng số: OPENING 0,5 · CV_DEEP_DIVE 1 · JD_TECHNICAL 1,5 · SCENARIO 1,5 · câu nối tiếp 0,5 · không có giai đoạn 1.',
                        'Điểm tổng = Σ(điểm × trọng số) / Σ(trọng số), làm tròn 1 chữ số thập phân.',
                        'Điểm gộp 4 chiều = 0,35 kỹ thuật + 0,30 giải quyết vấn đề + 0,15 giao tiếp + 0,20 thực tế; lệch điểm tổng tối đa 1,5.'
                      ],
                      note: 'Provider (`validateEvaluation`) cũng gọi hàm này, nên không còn hai công thức.'
                    })
                  ]
                }),
                service('Lộ trình học 0 token', 'services/interview/learning-path.ts', {
                  symbols: ['loadLearningPath', 'buildLearningPath'],
                  does: 'Dựng lộ trình học bằng code (P5-2): kỹ năng làm kém trong buổi + ý chính còn thiếu, gộp với kế hoạch học của báo cáo Fit. Không gọi AI.',
                  how: [
                    'Gom điểm các câu theo kỹ năng của câu: trung bình < 4 → High, < 6 → Medium, từ 6 trở lên không vào lộ trình.',
                    'Gợi ý liệt kê ý chính nói sai / còn thiếu (tối đa 3), cùng quy tắc với trang kết quả.',
                    'Phiên JD+CV: thêm kỹ năng trong `FitAssessment.learningPlan` chưa được hỏi trong buổi; xếp High → Medium → Low, tối đa 8 mục.'
                  ],
                  note: 'Lỗi đọc DB → lộ trình rỗng, không làm hỏng việc chấm.'
                }),
                service('Lưu kết quả, phiên → COMPLETED', 'services/interview/InterviewOperationProcessor.ts', {
                  symbols: ['commitEvaluation'],
                  does: 'Trong một transaction: lưu kết quả chấm, ghi điểm / nhận xét vào từng câu, phiên EVALUATING → COMPLETED, thao tác và bản nộp COMPLETED, chốt suất quota.',
                  how: [
                    'Kiểm tra còn giữ khoá thao tác và bản nộp chưa hoàn tất (tránh ghi hai lần).',
                    'Tạo `InterviewEvaluationResult` gắn với phiên, phiên bản bản nộp, thao tác.',
                    'Phát `STATE_CHANGED` (COMPLETED) sau khi transaction thành công.'
                  ],
                  children: [
                    model('Kết quả chấm điểm', 'models/interview-evaluation-result.model.ts', {
                      symbols: ['InterviewEvaluationResultModel'],
                      does: 'Collection lưu kết quả chấm cuối buổi: điểm tổng, điểm theo tiêu chí, nhận xét từng câu, điểm mạnh / yếu, lộ trình học.'
                    })
                  ]
                }),
                infra('Phát STATE_CHANGED → SSE', 'infrastructure/events/InterviewEventBus.ts', {
                  symbols: ['InterviewEventBus'],
                  does: 'Báo cho các kết nối SSE đang mở rằng phiên đã COMPLETED (hoặc FAILED), để phòng phỏng vấn chuyển sang trang kết quả.'
                })
              ]
            })
          ]
        })
      ],
      { does: 'Phần chạy nền: AI chấm cả buổi một lần, code kiểm tra và lưu kết quả.' }
    ),
    page('Trang kết quả /interview/:sessionId/result', 'pages/InterviewResultPage.tsx', {
      symbols: ['InterviewResultPage'],
      does: 'Màn hình kết quả: điểm tổng, biểu đồ radar, khối "Theo yêu cầu JD", nhận xét từng câu, lộ trình học; chuyển được tiếng Việt / tiếng Anh.',
      how: [
        'Tải phiên (kèm câu hỏi, điểm, kết quả) cùng danh mục vị trí / cấp độ để hiện tên.',
        'Truyền dữ liệu xuống các khối con bên dưới.'
      ],
      children: [
        apiClient('Tải phiên', 'services/api/interviewApi.ts', {
          symbols: ['fetchInterviewSession'],
          does: 'Gọi GET /interviews/:id với tham số thời gian và `cache: no-store` để luôn lấy bản mới nhất, không dùng bản trình duyệt lưu đệm.',
          children: [
            route('interview.route.ts', '/interviews', 'GET', '/:id', {
              does: 'Cửa vào xem một phiên (dùng cho cả phòng phỏng vấn và trang kết quả).',
              children: [
                controller('Xem phiên', 'controllers/interview.controller.ts', {
                  symbols: ['getSession'],
                  does: 'Gọi `interviewService.getInterviewSession(id, userId)` và trả phiên.',
                  children: [
                    service('Đọc phiên + kết quả', 'services/interview/InterviewService.ts', {
                      symbols: ['getInterviewSession'],
                      does: 'Tìm phiên trong phạm vi của chính người dùng; không thấy → 404 `INTERVIEW_NOT_FOUND`.',
                      children: [
                        repository('Ép phạm vi chủ sở hữu', 'repositories/interview.repository.ts', {
                          symbols: ['forOwner'],
                          does: 'Tạo một repository "chỉ nhìn thấy dữ liệu của người này": mọi truy vấn sau đó tự thêm điều kiện chủ sở hữu.',
                          note: 'Nhờ vậy service không thể vô tình đọc phiên của người khác dù quên kiểm tra.'
                        }),
                        repository('Ý chính đạt / thiếu', 'repositories/interview.repository.ts', {
                          symbols: ['findById', 'buildKeyPointReview', 'buildScoreCheckFlag'],
                          does: 'Phiên COMPLETED: mỗi câu có ý chính được kèm `keyPointReview` {covered, missing, misconception} và `scoreCheckFlag`, tính lại 0 token khi đọc.',
                          how: [
                            'SCORE-1: `buildScoreCheckFlag` gọi `crossCheckScore` (score-cross-check.ts) → cờ kiểm chéo điểm AI hoặc null.',
                            'Dùng `keyPointReport` (AnswerAssessor.ts): cùng quy tắc so khớp với lúc phỏng vấn (so theo từng mệnh đề, liệt kê từ khoá rời rạc không tính; từ có sẵn trong câu hỏi không tính).',
                            '`misconception`: các ý còn thiếu mà câu trả lời trúng "phát biểu sai hay gặp"; giao diện ghi chú "có dấu hiệu nói chưa đúng".',
                            'Câu kết (CLOSING) và câu không có ý chính → null. Không trả alias / trọng số / phát biểu sai.'
                          ],
                          note: 'Trước khi chấm xong KHÔNG trả: ý chính là đáp án gợi ý, lộ sớm thì người dùng chép vào câu trả lời.'
                        }),
                        repository('Đối chiếu với CV', 'repositories/interview.repository.ts', {
                          symbols: ['buildSkillEvidence'],
                          does: 'Phiên COMPLETED có CV: trả `skillEvidence` {notShown: CV ghi mà chưa câu nào trả lời đạt, hidden: thể hiện được mà CV chưa ghi}, kèm tên kỹ năng.',
                          how: [
                            'Đọc `conversation.skillSignals` (INFLATED có `onCv = true` → notShown; HIDDEN → hidden), tra tên trong `SkillNode`.',
                            'Phiên không có `conversation.cvSkillIds` (phiên MANUAL, phiên cũ) → null, trang kết quả ẩn khối này.'
                          ],
                          note: 'Giao diện ghi rõ là đối chiếu tự động, chỉ để gợi ý, không kết luận ứng viên nói sai CV.'
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        }),
        component('Màn "AI chưa chấm được" + chấm lại', 'features/InterviewResult/components/EvaluationFailedView.tsx', {
          symbols: ['EvaluationFailedView'],
          does: 'Khi AI chấm lỗi hết lượt thử (phiên FAILED, failedStage EVALUATION): báo câu trả lời vẫn được lưu, hiện điểm sơ bộ từng câu và nút "Chấm lại bằng AI".',
          how: [
            'Điểm sơ bộ lấy từ `provisionalEvaluation` của phiên: ước tính 0 token từ độ phủ ý chính, tối đa 6/10 mỗi câu, ghi rõ không phải điểm chính thức.',
            'Bấm nút → `retryEvaluation`; trang chuyển sang "AI đang chấm…" và hỏi lại server mỗi 3 giây tới khi COMPLETED hoặc FAILED.'
          ],
          note: 'Lịch sử hiện "Xem & chấm lại" cho phiên này thay vì "Không khả dụng" (`isRetryableFailure`).',
          children: [
            apiClient('Gửi yêu cầu chấm lại', 'services/api/interviewApi.ts', {
              symbols: ['retryEvaluation'],
              does: 'POST /interviews/:id/evaluation/retry kèm `expectedVersion`; Idempotency-Key gắn với version hiện tại nên bấm lại khi mất mạng không tạo lệnh thứ hai.',
              children: [
                route('interview.route.ts', '/interviews', 'POST', '/:id/evaluation/retry', {
                  does: 'Cửa vào chấm lại: đăng nhập, đúng chủ phiên, kiểm tra body/header, giới hạn tần suất gọi AI. KHÔNG trừ quota phỏng vấn ngày.',
                  children: [
                    validator('Kiểm tra yêu cầu chấm lại', 'validators/interview.validator.ts', {
                      symbols: ['interviewRetryEvaluationSchema'],
                      does: 'Bắt buộc header Idempotency-Key và body chỉ có `expectedVersion`; không nhận câu trả lời mới.'
                    }),
                    controller('Chấm lại', 'controllers/interview.controller.ts', {
                      symbols: ['retryEvaluation'],
                      does: 'Gọi `InterviewWorkflowService.retryEvaluation` và trả 202 kèm biên nhận thao tác.',
                      children: [
                        service('Đưa lệnh chấm lại vào Outbox', 'services/interview/InterviewWorkflowService.ts', {
                          symbols: ['retryEvaluation', 'enqueueEvaluation'],
                          does: 'Trong một transaction: sao chép bản nộp bị lỗi gần nhất thành bản nộp mới, ghi lệnh chấm vào Outbox, chuyển phiên FAILED → EVALUATING.',
                          how: [
                            'Chỉ nhận phiên FAILED do chấm điểm, đúng `expectedVersion`, tối đa 3 lần / 24 giờ (đếm OperationRecord của route này).',
                            'Trùng Idempotency-Key + cùng nội dung → trả lại biên nhận cũ.',
                            'Sai trạng thái → 409 `EVALUATION_NOT_RETRYABLE`; sai version → 409 `STATE_CONFLICT`; quá số lần → 429 `EVALUATION_RETRY_LIMIT`.',
                            'Worker chấm lại bằng đúng luồng nền ở trên; thành công thì xoá điểm sơ bộ.'
                          ],
                          note: 'Giới hạn ở `MAX_EVALUATION_RETRIES_PER_DAY` (domain/interview/constants.ts).'
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        }),
        component('Radar điểm theo tiêu chí', 'features/InterviewResult/components/RadarScoreChart.tsx', {
          symbols: ['RadarScoreChart'],
          does: 'Biểu đồ radar (recharts) điểm từng tiêu chí trên thang 10, tên tiêu chí dịch sang tiếng Việt khi chọn vi.'
        }),
        component('Nhận xét từng câu', 'features/InterviewResult/components/FeedbackList.tsx', {
          symbols: ['FeedbackList'],
          does: 'Danh sách câu hỏi + câu trả lời + điểm + nhận xét; câu nối tiếp hiện ngay dưới câu chính của nó, câu kết hiện riêng ở cuối và không có điểm.',
          how: [
            'Phase 4: dưới nhận xét AI có khối "Ý chính: đã nêu x/y" (✓ đã nêu, ○ còn thiếu), ghi rõ chỉ là gợi ý ôn tập, không phải điểm.',
            'SCORE-1: câu có `scoreCheckFlag` hiện ghi chú "Điểm câu này nên xem lại" kèm lý do theo loại cờ; điểm giữ nguyên.'
          ]
        }),
        component('Lộ trình học', 'features/InterviewResult/components/LearningPathView.tsx', {
          symbols: ['LearningPathView'],
          does: 'Các chủ đề nên học tiếp do AI gợi ý, gắn nhãn ưu tiên cao / vừa / thấp; không có gợi ý thì ẩn.'
        }),
        component('Theo yêu cầu JD', 'features/InterviewResult/components/JdCoverageSummary.tsx', {
          symbols: ['JdCoverageSummary'],
          does: 'Với phiên tạo từ JD + CV: điểm trung bình theo từng giai đoạn (mở đầu, dự án CV, kỹ thuật JD, tình huống) và theo từng yêu cầu / dự án được hỏi.',
          note: 'Câu kết không tính; câu nối tiếp tính chung nhóm với câu chính của nó.'
        })
      ]
    })
  ]
};
