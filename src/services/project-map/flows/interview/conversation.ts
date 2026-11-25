// Tác dụng: Luồng "Phỏng vấn hội thoại theo lượt" trên sơ đồ: phòng chat, gửi từng câu trả lời, chấm độ phủ 0 token,
//   quyết định hỏi nối tiếp / sang chủ đề mới / câu kết / kết thúc, đổi độ khó, và đưa lệnh chấm điểm vào Outbox.
import { FeatureFlowSpec } from '../../flow-spec';
import { ai, apiClient, component, controller, domain, group, hook, page, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'conversation',
  title: 'Phỏng vấn hội thoại theo lượt',
  group: 'INTERVIEW',
  summary:
    'Phiên mặc định (strategy ADAPTIVE) diễn ra như một cuộc chat: hệ thống hỏi một câu, người dùng trả lời, server chấm nhanh độ phủ ý chính (0 token) rồi quyết định hỏi nối tiếp, sang chủ đề kế tiếp (có thể tăng / giảm độ khó), hỏi câu kết hay kết thúc. Giới hạn: 5 câu chính, tối đa 3 câu nối tiếp, AI viết câu nối tiếp tối đa 2 lần / phiên. Điểm chính thức chỉ chấm MỘT lần ở cuối buổi.',
  children: [
    page('Trang /interview/:sessionId', 'pages/InterviewRoomPage.tsx', {
      symbols: ['InterviewRoomPage'],
      does: 'Trang phòng phỏng vấn. Không có id phiên trên URL thì quay về /setup; có thì mở `InterviewRoom`, nơi chọn giao diện phù hợp với loại phiên.',
      note: '`InterviewRoom` hiện `ConversationRoom` cho phiên hội thoại (có `conversation`), còn phiên bài thi 5 câu kiểu cũ thì hiện phòng làm bài cũ.',
      children: [
        component('Phòng chat', 'features/InterviewRoom/ConversationRoom.tsx', {
          symbols: ['ConversationRoom'],
          does: 'Giao diện chat: các câu hỏi và câu trả lời xếp theo thứ tự, ô trả lời cho lượt hiện tại, câu mới hiện kèm hiệu ứng gõ chữ.',
          how: [
            'Mỗi lượt có một ô nhập; nội dung đang gõ được lưu nháp vào sessionStorage theo `questionId` (tải lại trang không mất).',
            'Bấm gửi (hoặc hết giờ thì tự gửi) gọi `answerTurn` với `expectedVersion` hiện tại.',
            'Server trả câu tiếp theo → thêm vào khung chat; nếu là lượt cuối thì chuyển sang chờ chấm điểm.',
            'Có thể trả lời bằng giọng nói (xem chức năng "Trả lời bằng giọng nói"), đổi ngôn ngữ hiển thị vi / en.'
          ],
          children: [
            component('Thẻ câu hỏi', 'features/InterviewRoom/components/QuestionCard.tsx', {
              symbols: ['QuestionCard'],
              does: 'Hiển thị một câu hỏi: nội dung (chuyển được vi / en), giai đoạn, và ngữ cảnh lấy từ CV / JD (VD: "về dự án X trong CV").'
            }),
            hook('Cảnh báo khi đóng tab', 'features/InterviewRoom/hooks/useBeforeUnload.ts', {
              symbols: ['useBeforeUnload'],
              does: 'Khi đang phỏng vấn mà người dùng đóng / tải lại tab, trình duyệt hỏi xác nhận để tránh mất câu đang gõ.'
            }),
            hook('Đếm giờ', 'features/InterviewRoom/hooks/useInterviewTimer.ts', {
              symbols: ['useInterviewTimer'],
              does: 'Đếm ngược thời gian trả lời, tính từ mốc thời gian server ghi (nên tải lại trang không được cộng thêm giờ); hết giờ thì gọi `onTimeUp`.'
            })
          ]
        })
      ]
    }),
    apiClient('Gửi câu trả lời', 'services/api/interviewApi.ts', {
      symbols: ['answerTurn'],
      does: 'Gửi POST /interviews/:id/turns với `{ expectedVersion, questionId, candidateAnswer | skipped, inputMode }`, nhận ngay câu hỏi tiếp theo.',
      note: '`Idempotency-Key` gắn theo từng câu hỏi (`turn:<questionId>`), nên mất mạng rồi gửi lại cũng không tạo lượt trùng.',
      children: [
        route('interview.route.ts', '/interviews', 'POST', '/:id/turns', {
          does: 'Cửa vào trả lời một lượt: đăng nhập → vai trò → đúng chủ phiên → kiểm tra request → giới hạn tần suất → controller.',
          children: [
            validator('Kiểm tra lượt', 'validators/interview.validator.ts', {
              symbols: ['interviewTurnSchema'],
              does: 'Kiểm tra body (version, id câu hỏi, câu trả lời hoặc cờ bỏ qua, cách nhập TEXT / VOICE / MIXED), id phiên và bắt buộc có header `Idempotency-Key`.'
            }),
            controller('Nhận lượt trả lời', 'controllers/interview.controller.ts', {
              symbols: ['answerTurn'],
              does: 'Lấy các trường từ body và header, gọi `conversationService.answerTurn`, trả 200 kèm kết quả lượt.',
              children: [
                service('Xử lý một lượt', 'services/conversation/ConversationService.ts', {
                  symbols: ['answerTurn', 'findReplay'],
                  does: 'Trái tim của phỏng vấn hội thoại: lưu câu trả lời, chấm độ phủ, quyết định bước tiếp, tạo câu hỏi kế tiếp, tất cả trong một transaction.',
                  how: [
                    'Chống trùng: `findReplay` thấy cùng khoá + cùng nội dung → trả lại kết quả cũ; cùng khoá khác nội dung → 409 `IDEMPOTENCY_CONFLICT`.',
                    'Khoá lạc quan: phiên phải IN_PROGRESS, `version` đúng bằng `expectedVersion`, và câu đang trả lời đúng là câu hiện tại; sai → 409 `STATE_CONFLICT` (VD: hai tab cùng trả lời).',
                    'Chấm độ phủ (`assessAnswer`) → dò kỹ năng thể hiện → quyết định (`decideTurn`) → dựng câu nối tiếp / câu chính kế / câu kết.',
                    'Lưu câu trả lời và câu mới, tăng `version` của phiên lên 1. Lượt cuối: phiên chuyển EVALUATING và đưa lệnh chấm điểm vào Outbox.',
                    'Trả cho client câu hỏi mới + bản tóm tắt an toàn của hội thoại.'
                  ],
                  children: [
                    service('1. Chấm độ phủ ý chính (0 token)', 'services/conversation/AnswerAssessor.ts', {
                      symbols: ['assessAnswer'],
                      does: 'Ước lượng nhanh câu trả lời đã nói tới bao nhiêu % "ý chính mong đợi" của câu hỏi, để quyết định có cần hỏi thêm không. Không phải điểm chính thức.',
                      how: [
                        'Trả lời rỗng / bấm bỏ qua → `SKIPPED`, độ phủ 0.',
                        'Câu ngắn (< 25 từ) chứa cụm kiểu "không biết", "chưa làm" → đánh dấu `dontKnow`.',
                        'So từ khoá của từng ý chính với câu trả lời, cộng theo trọng số → `coverage` 0–1, kèm danh sách ý còn thiếu.',
                        'Từ đã có sẵn trong câu hỏi không được tính (nhắc lại câu hỏi không "trúng" ý nào); câu kỹ thuật không trúng ý nào → WEAK dù nói dài.'
                      ],
                      note: 'Số liệu và "tôi/mình/I/we" chỉ được cộng điểm ở câu hỏi về bản thân (OPENING, CV_DEEP_DIVE, DISCOVERY).'
                    }),
                    service('2. Quyết định bước tiếp', 'services/conversation/TurnDecider.ts', {
                      symbols: ['decideTurn', 'isGreyZone'],
                      does: 'Chọn một trong 4 hướng: FOLLOW_UP (hỏi nối tiếp), NEXT (sang câu chính kế), CLOSING (hỏi câu kết), FINISH (kết thúc).',
                      how: [
                        'Vừa trả lời câu kết → FINISH.',
                        'Hỏi nối tiếp khi: đang ở câu chính, câu này chưa được hỏi nối tiếp, còn lượt (< 3), và câu trả lời ở "vùng xám" (độ phủ 20%–60%, không rỗng, không "không biết").',
                        'Nguồn câu nối tiếp theo thứ tự ưu tiên: soạn sẵn trong ngân hàng → AI (nếu AI sống và còn < 2 lần) → câu mẫu.',
                        'Không hỏi nối tiếp: còn câu chính → NEXT, hết → CLOSING.'
                      ],
                      note: 'Trả lời quá tốt (≥ 60%) hoặc quá kém (< 20%) đều không hỏi nối tiếp: tốt thì không cần, kém thì hỏi thêm cũng không giúp gì.'
                    }),
                    group(
                      'FOLLOW_UP: hỏi nối tiếp',
                      [
                        service('Dựng câu nối tiếp', 'services/conversation/ConversationService.ts', {
                          symbols: ['buildFollowUp'],
                          does: 'Tạo câu hỏi nối tiếp theo nguồn đã chọn (ngân hàng / AI / mẫu), kèm lời dẫn tự nhiên của người phỏng vấn; tăng bộ đếm câu nối tiếp.',
                          note: 'AI lỗi thì không báo lỗi cho người dùng mà chuyển sang câu mẫu.',
                          children: [
                            service('Câu nối tiếp có sẵn trong ngân hàng', 'services/conversation/TurnDecider.ts', {
                              symbols: ['pickBankFollowUp'],
                              does: 'Mỗi câu ngân hàng có vài câu nối tiếp kèm ngưỡng "dùng khi độ phủ dưới X". Chọn câu có ngưỡng nhỏ nhất mà vẫn lớn hơn độ phủ hiện tại.',
                              note: 'Không câu nào khớp ngưỡng thì vẫn lấy câu có ngưỡng cao nhất: ưu tiên câu soạn sẵn hơn gọi AI.'
                            }),
                            ai('AI probe (≤ 2 / phiên)', 'services/ai/interview-probe-prompt.ts', {
                              symbols: ['probeQuestionSafely', 'INTERVIEW_PROBE_PROMPT_VERSION'],
                              does: 'Nhờ AI viết MỘT câu hỏi nối tiếp ngắn dựa trên câu hỏi, câu trả lời và các ý còn thiếu; kiểm tra JSON trước khi dùng.',
                              note: 'Tối đa `MAX_AI_PROBES` (= 2) lần mỗi phiên để giữ chi phí. Sửa prompt thì tăng `INTERVIEW_PROBE_PROMPT_VERSION` (hiện `IPROBE-v1`).'
                            })
                          ]
                        })
                      ],
                      { does: 'Câu trả lời còn thiếu ý: hỏi thêm một câu ngắn về đúng chỗ thiếu.' }
                    ),
                    group(
                      'NEXT: sang câu chính kế tiếp',
                      [
                        service('Chọn câu kế tiếp', 'services/conversation/ConversationService.ts', {
                          symbols: ['resolveNextMain', 'replan'],
                          does: 'Lấy ô kế tiếp trong kế hoạch 5 chủ đề, điều chỉnh độ khó theo phong độ gần đây, rồi chọn câu thật cho ô đó.',
                          how: [
                            '`replan`: lấy trung bình độ phủ 2 câu gần nhất (quy ra thang 10). ≥ 8 → các câu còn lại khó hơn 1 bậc; ≤ 4 → dễ hơn 1 bậc. Tối đa 2 lần mỗi phiên, lệch tối đa ±2 bậc.',
                            '`resolveNextMain`: ô kiểu BANK → chọn trễ một câu trong ngân hàng (không lặp câu đã dùng); ô kiểu PERSONALIZED → dùng bản nháp AI đã viết sẵn lúc sinh câu hỏi.',
                            'Không chọn được câu nào → dùng câu dự phòng dựng từ CV.'
                          ],
                          children: [
                            service('Lập lại kế hoạch, đổi độ khó', 'services/selection/AdaptivePlanner.ts', {
                              symbols: ['replan', 'resolveNext'],
                              does: 'Quy tắc tăng / giảm độ khó của các ô CHƯA hỏi theo điểm gần đây; câu đã hỏi giữ nguyên.',
                              how: [
                                '`replan`: điểm gần đây ≥ 8 → +1, ≤ 4 → −1, còn lại giữ nguyên; chỉ được replan tối đa 2 lần.',
                                '`resolveNext`: chấm và chọn câu cho ô kế tiếp bằng chính `SelectionEngine` (độ khó lệch tối đa 1 bậc).'
                              ]
                            }),
                            service('Chọn trễ một câu trong kho', 'services/selection/QuestionSelectionService.ts', {
                              symbols: ['pickAdaptiveBankQuestion', 'loadBankFollowUps'],
                              does: 'Hai điểm vào cho phiên hội thoại: chọn một câu ngân hàng cho lượt kế tiếp, và tải sẵn các câu nối tiếp soạn sẵn của câu đó. 0 token.',
                              children: [
                                service('Bộ chọn theo lượt', 'services/selection/AdaptiveQuestionPicker.ts', {
                                  symbols: ['pick'],
                                  does: 'Chọn câu ngân hàng ngay lúc cần (không chọn trước từ đầu buổi), dựa trên độ khó đã điều chỉnh và kỹ năng người dùng đã thể hiện / khai không đúng.',
                                  how: [
                                    'Phiên JD + CV: lấy câu theo kỹ năng JD và theo công nghệ đã chọn; phiên thủ công: theo vị trí / cấp độ / công nghệ.',
                                    'Bỏ các câu đã dùng trong phiên, chấm điểm và chọn câu tốt nhất cho ô.',
                                    'Kho cạn thì trả `null` để nơi gọi dùng câu dự phòng.'
                                  ]
                                })
                              ]
                            }),
                            service('Câu dự phòng theo giai đoạn', 'services/selection/CvGroundedQuestionBuilder.ts', {
                              symbols: ['CvGroundedQuestionBuilder'],
                              does: 'Khi ngân hàng không còn câu phù hợp: ghép câu hỏi từ dự án / kinh nghiệm trong CV theo giai đoạn của ô, 0 token.'
                            })
                          ]
                        }),
                        service('Lời dẫn chuyển chủ đề en/vi', 'services/conversation/interviewer-lines.ts', {
                          symbols: ['transitionLead', 'followUpLead'],
                          does: 'Câu nói của "người phỏng vấn" trước câu hỏi mới: ghi nhận câu trả lời trước, giới thiệu chủ đề tiếp, báo khi câu khó hơn / dễ hơn.',
                          how: [
                            'Chọn câu ghi nhận theo chất lượng câu trả lời trước (tốt / tạm / bỏ qua…).',
                            'Thêm câu giới thiệu theo giai đoạn kế (kỹ thuật, tình huống, câu kết…) và gợi ý độ khó nếu vừa đổi.',
                            'Xoay vòng nhiều mẫu câu theo `seed` để đỡ lặp; có cả bản tiếng Anh và tiếng Việt.'
                          ]
                        })
                      ],
                      { does: 'Câu trả lời đủ (hoặc đã hỏi nối tiếp rồi): chuyển sang chủ đề chính tiếp theo trong kế hoạch.' }
                    ),
                    service('Phát hiện kỹ năng thể hiện', 'services/discovery/DemonstratedSkillDetector.ts', {
                      symbols: ['detect'],
                      does: 'Đọc câu trả lời để biết kỹ năng nào trong CV được thể hiện thật (CONFIRMED), kỹ năng nào CV ghi mà không thấy (INFLATED), kỹ năng nào lộ ra ngoài CV (HIDDEN).',
                      how: [
                        'Dò tên kỹ năng trong câu trả lời bằng `SkillNormalizer` (không gọi AI).',
                        'Mỗi kỹ năng có tín hiệu = số lần nhắc × độ sâu; tín hiệu này giúp bộ chọn câu ở lượt sau.'
                      ]
                    }),
                    group(
                      'FINISH: kết thúc',
                      [
                        service('Đưa lệnh chấm điểm vào Outbox', 'services/interview/InterviewWorkflowService.ts', {
                          symbols: ['enqueueEvaluation'],
                          does: 'Ở lượt cuối: tạo bản nộp gồm các câu chính + câu nối tiếp đã trả lời, tạo thao tác SUBMIT_ANSWERS và sự kiện Outbox để worker chấm điểm.',
                          how: [
                            'Chạy BÊN TRONG transaction của lượt cuối: `OperationRecord` + `InterviewSubmission` + giữ suất quota + `OutboxEvent`.',
                            'Nơi gọi tự chuyển phiên sang EVALUATING (so-và-đổi theo `version`).'
                          ],
                          note: 'Câu kết (CLOSING) không được chấm. Phần chấm điểm xem ở chức năng "Chấm điểm & xem kết quả".'
                        })
                      ],
                      { does: 'Trả lời xong câu kết: khoá phiên lại và gửi đi chấm điểm.' }
                    ),
                    service('Bản tóm tắt an toàn trả client', 'services/conversation/conversation-summary.ts', {
                      symbols: ['summarizeConversation'],
                      does: 'Chỉ gửi cho trình duyệt: giai đoạn, câu hiện tại, đã hỏi mấy / tổng mấy câu chính, đã dùng mấy câu nối tiếp.',
                      note: 'Cố ý KHÔNG gửi kế hoạch, bản nháp câu sau, ý chính mong đợi: người dùng không thể xem trước đáp án.'
                    }),
                    domain('Kiểu trạng thái hội thoại', 'domain/interview/conversation.ts', {
                      does: 'Định nghĩa `ConversationState` (lưu ở `InterviewSession.conversation`): kế hoạch 5 ô, câu hiện tại, bộ đếm, lịch sử độ phủ, độ lệch độ khó, câu đã dùng.',
                      note: 'Phiên kiểu bài thi cũ có `conversation = null`; đó là cách giao diện biết phải hiện phòng nào.'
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
};
