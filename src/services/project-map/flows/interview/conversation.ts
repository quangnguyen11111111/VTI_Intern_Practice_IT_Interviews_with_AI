// Tác dụng: Luồng "Phỏng vấn hội thoại theo lượt" trên sơ đồ: phòng chat, gửi từng câu trả lời, chấm độ phủ 0 token,
//   quyết định hỏi nối tiếp / sang chủ đề mới / câu kết / kết thúc, đổi độ khó, và đưa lệnh chấm điểm vào Outbox.
import { FeatureFlowSpec } from '../../flow-types';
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
      does: 'Gửi POST /interviews/:id/turns với `{ expectedVersion, questionId, candidateAnswer | skipped, inputMode, intent }`, nhận ngay câu hỏi tiếp theo.',
      note: '`Idempotency-Key` gắn theo từng câu hỏi (`turn:<questionId>`), nên mất mạng rồi gửi lại cũng không tạo lượt trùng.',
      children: [
        route('interview.route.ts', '/interviews', 'POST', '/:id/turns', {
          does: 'Cửa vào trả lời một lượt: đăng nhập → vai trò → đúng chủ phiên → kiểm tra request → giới hạn tần suất → controller.',
          children: [
            validator('Kiểm tra lượt', 'validators/interview.validator.ts', {
              symbols: ['interviewTurnSchema'],
              does: 'Kiểm tra body (version, id câu hỏi, câu trả lời hoặc cờ bỏ qua, cách nhập, `intent` AUTO / ANSWER / CLARIFY), id phiên và header `Idempotency-Key`.'
            }),
            controller('Nhận lượt trả lời', 'controllers/interview.controller.ts', {
              symbols: ['answerTurn'],
              does: 'Lấy các trường từ body và header, gọi `conversationService.answerTurn`, trả 200 kèm kết quả lượt.',
              children: [
                service('Xử lý một lượt', 'services/conversation/ConversationService.ts', {
                  symbols: ['answerTurn'],
                  does: 'Trái tim của phỏng vấn hội thoại: điều phối 5 bước của một lượt; mỗi bước nằm ở một file riêng (SPLIT-1), file này chỉ gọi lần lượt.',
                  how: [
                    'Chống trùng (`turn-store.ts` `findReplay`): cùng khoá + cùng nội dung → trả lại kết quả cũ; cùng khoá khác nội dung → 409 `IDEMPOTENCY_CONFLICT`.',
                    'Khoá lạc quan: phiên phải IN_PROGRESS, `version` đúng bằng `expectedVersion`, và câu đang trả lời đúng là câu hiện tại; sai → 409 `STATE_CONFLICT` (VD: hai tab cùng trả lời).',
                    'Trước khi chấm: tin nhắn là ứng viên HỎI LẠI về câu hỏi (CLARIFY-1) → trả lời làm rõ, câu hiện tại giữ nguyên, không tính là trả lời.',
                    'Chấm độ phủ (`assessAnswer`) → dò kỹ năng thể hiện → quyết định (`decideTurn`) → dựng câu nối tiếp / câu chính kế / câu kết.',
                    'Lưu câu trả lời và câu mới, tăng `version` của phiên lên 1. Lượt cuối: phiên chuyển EVALUATING và đưa lệnh chấm điểm vào Outbox.',
                    'Trả cho client câu hỏi mới + bản tóm tắt an toàn của hội thoại.'
                  ],
                  children: [
                    service('Kiểm tra trước khi coi là câu trả lời', 'services/conversation/pre-answer-checks.ts', {
                      symbols: ['runPreAnswerChecks'],
                      does: 'Gọi lần lượt: hỏi lại (0), lạc đề (0b), câu kết (FINISH). Hỏi lại / lạc đề → trả lời ngay, câu đang hỏi giữ nguyên; còn lại → đi tiếp như câu trả lời.',
                      note: 'Chạy ngoài transaction vì có thể gọi AI; token AI đã dùng được cộng vào phiên ở bước ghi DB.'
                    }),
                    service('Quyết định lượt tiếp theo', 'services/conversation/TurnPlanner.ts', {
                      symbols: ['planNext'],
                      does: 'Chỉ tính toán, không ghi DB: chấm độ phủ (1) → dò kỹ năng → quyết định (2) → dựng câu nối tiếp / chọn câu chính kế / câu kết.',
                      note: 'Ngoài transaction vì AI probe có thể chờ tới 12 giây.'
                    }),
                    service('Ghi lượt vào DB', 'services/conversation/turn-store.ts', {
                      symbols: ['commitTurn', 'findReplay', 'replayResponse'],
                      does: 'Một transaction: OperationRecord của lượt → lưu câu trả lời → chèn câu kế tiếp → (lượt cuối) đưa lệnh chấm vào Outbox → tăng `version` phiên bằng so-và-đổi.',
                      note: 'Bước nào không khớp → huỷ cả transaction, 409. Hai request cùng khoá chạy song song → request thua trả lại kết quả của request thắng.'
                    }),
                    group(
                      '0. Ứng viên hỏi lại về câu hỏi',
                      [
                        service('Nhận diện hỏi lại (0 token)', 'services/conversation/clarification-detector.ts', {
                          symbols: ['classifyMessage'],
                          does: 'Đoán tin nhắn là câu trả lời, câu hỏi lại về câu hỏi, hay xin đáp án / gợi ý, chỉ bằng so mẫu chữ (có dấu và không dấu, vi / en).',
                          how: [
                            'Bấm nút "Hỏi lại" (`intent` CLARIFY) → luôn là hỏi lại; hết giờ tự gửi / "gửi lại như câu trả lời" (`intent` ANSWER) → luôn là trả lời.',
                            'Tin nhắn dài hơn 45 từ → câu trả lời. Có cụm xin đáp án / gợi ý / "đúng không" → xin đáp án.',
                            'Có cụm hỏi lại rõ ràng ("ý anh là", "nhắc lại câu hỏi", "what do you mean") → hỏi lại (mạnh); chỉ là câu ngắn có dấu hỏi → hỏi lại (yếu, để AI xác nhận).'
                          ],
                          note: 'Cụm dễ trùng với câu trả lời ("phạm vi", "không hiểu") chỉ tính khi có dấu hỏi hoặc tin rất ngắn; "giả định" chỉ so có dấu vì bỏ dấu trùng "gia đình".'
                        }),
                        service('Trả lời làm rõ, không lộ đáp án', 'services/conversation/clarification-responder.ts', {
                          symbols: ['respondToClarification', 'replyLeaks', 'clarificationTemplate'],
                          does: 'Quyết định trả lời thế nào: câu mẫu (xin đáp án, hết lượt, AI lỗi) hay lời AI đã qua hậu kiểm; hoặc trả lại cho luồng trả lời thường.',
                          how: [
                            'Giới hạn: 2 lần mỗi câu, 6 lần mỗi phiên; hết lượt → câu mẫu "mình đã làm rõ rồi".',
                            'Xin đáp án / gợi ý → câu mẫu từ chối, KHÔNG gọi AI (0 token).',
                            'AI không được nhận ý chính mong đợi; hậu kiểm 0 token: lời làm rõ chứa từ khoá của ý chính (không có sẵn trong câu hỏi) hoặc xác nhận "đúng rồi" → thay bằng câu mẫu nhắc lại câu hỏi.',
                            'AI bảo tin nhắn thật ra là câu trả lời → đi tiếp như câu trả lời (token vẫn được cộng).'
                          ],
                          children: [
                            ai('AI làm rõ câu hỏi', 'services/ai/interview-clarify-prompt.ts', {
                              symbols: ['clarifyQuestionSafely', 'INTERVIEW_CLARIFY_PROMPT_VERSION'],
                              does: 'AI phân loại tin nhắn (CLARIFY / SEEKS_ANSWER / ANSWER) và viết lời làm rõ ngắn ≤ 60 từ, cấm đưa đáp án, gợi ý hay xác nhận đúng sai.',
                              note: 'Circuit `AI_CLARIFY`, quá 12 giây thì bỏ (dùng câu mẫu). Sửa prompt thì tăng `INTERVIEW_CLARIFY_PROMPT_VERSION` (hiện `ICLARIFY-v1`).'
                            })
                          ]
                        }),
                        service('Ghi lượt hỏi lại', 'services/conversation/turn-store.ts', {
                          symbols: ['recordClarification'],
                          does: 'Trong một transaction: ghi lần hỏi lại vào câu đang hỏi, tăng `version` và bộ đếm `clarificationsUsed`; trả action CLARIFY kèm chính câu đó.',
                          note: 'Lời làm rõ không gửi cho AI chấm điểm; câu hỏi vẫn chờ câu trả lời thật.'
                        })
                      ],
                      { does: 'Người dùng hỏi lại khi câu hỏi chưa rõ: người phỏng vấn làm rõ nhưng không đưa đáp án; lượt không bị tính là đã trả lời.' }
                    ),
                    group(
                      '0b. Kéo ứng viên về câu hỏi khi trả lời lạc đề',
                      [
                        service('Lọc và quyết định kéo lại', 'services/conversation/off-topic-redirect.ts', {
                          symbols: ['offTopicCandidate', 'checkOffTopic', 'redirectLine'],
                          does: 'Câu trả lời dài mà không trúng ý chính nào thì nhờ AI xác nhận lạc đề; lạc đề thật thì người phỏng vấn nhắc lại câu hỏi, câu hỏi giữ nguyên.',
                          how: [
                            'Lọc 0 token: câu chính / câu nối tiếp (bỏ câu mở đầu và câu kết), ≥ 25 từ, không phải "không biết", không trúng ý chính nào, không nói sai ý nào (nói sai vẫn là đúng chủ đề).',
                            'Không xét khi ứng viên bấm "Giữ nguyên câu trả lời này" (`intent` ANSWER) hoặc câu đã bị kéo lại; mỗi câu 1 lần, mỗi phiên 3 lần.',
                            'Chỉ AI trả OFF_TOPIC mới kéo lại; ON_TOPIC / PARTIAL / AI lỗi / quá 12 giây → lượt đi tiếp như thường (không chắc thì không kéo lại).',
                            'Lời kéo lại là câu mẫu trích lại câu hỏi (0 token, không thể lộ đáp án); lưu vào `clarifications` với outcome REDIRECTED, ghi bằng cùng transaction của lượt hỏi lại, không tính lượt hỏi lại.'
                          ],
                          note: 'AI lỗi ghi log `ai.redirect_check_failed` (mã lý do, thời gian chờ). Lần trả lời sau khi bị kéo lại mới được lưu và chấm.',
                          children: [
                            ai('AI xác nhận lạc đề', 'services/ai/interview-relevance-prompt.ts', {
                              symbols: ['judgeRelevanceSafely', 'INTERVIEW_RELEVANCE_PROMPT_VERSION'],
                              does: 'AI chỉ trả một nhãn: ON_TOPIC / PARTIAL / OFF_TOPIC; sai, nông, thiếu ý nhưng đúng chủ đề vẫn là ON_TOPIC.',
                              note: 'Circuit `AI_RELEVANCE`, không suy nghĩ (như câu nối tiếp), chờ tối đa 12 giây. Sửa prompt thì tăng `INTERVIEW_RELEVANCE_PROMPT_VERSION` (hiện `IRELEVANCE-v1`).'
                            })
                          ]
                        })
                      ],
                      { does: 'Ứng viên trả lời sang chuyện khác: người phỏng vấn kéo lại một lần như phỏng vấn thật, thay vì lặng lẽ chuyển câu.' }
                    ),
                    service('1. Chấm độ phủ ý chính (0 token)', 'services/conversation/AnswerAssessor.ts', {
                      symbols: ['assessAnswer'],
                      does: 'Ước lượng nhanh câu trả lời đã nói tới bao nhiêu % "ý chính mong đợi" của câu hỏi, để quyết định có cần hỏi thêm không. Không phải điểm chính thức.',
                      how: [
                        'Trả lời rỗng / bấm bỏ qua → `SKIPPED`, độ phủ 0.',
                        'Câu ngắn (< 25 từ) chứa cụm kiểu "không biết", "chưa làm" → đánh dấu `dontKnow`.',
                        'So từ khoá của từng ý chính với câu trả lời, cộng theo trọng số → `coverage` 0–1, kèm danh sách ý còn thiếu.',
                        'So theo từng mệnh đề: một ý chỉ "trúng" khi từ khoá đứng cạnh một dấu hiệu khác hoặc nằm trong một câu nói thật; liệt kê từ khoá rời rạc không được tính.',
                        'Từ đã có sẵn trong câu hỏi không được tính (nhắc lại câu hỏi không "trúng" ý nào); câu kỹ thuật không trúng ý nào → WEAK dù nói dài; câu dưới 12 từ không được STRONG.',
                        'Câu nói thật (không phải danh sách từ khoá) chỉ cần ≥ 2 từ khoá của nhãn ý chính và ≥ 1/3 số từ đó, để câu đúng diễn đạt khác vẫn được tính.',
                        'Mỗi ý chính có danh sách "phát biểu sai hay gặp" (`misconceptions`, cụm "a + b" cùng mệnh đề, có phủ định thì bỏ qua, kể cả "đừng / chớ"). Câu đang phản bác cách sai ("anti-pattern là…", "… là cách sai", "nhiều người nghĩ … nhưng thực ra …") cũng bỏ qua. Trúng → ý đó không tính, độ phủ chặn ở 0,45 (vùng xám, được hỏi nối tiếp).'
                      ],
                      note: 'Chỉ bắt được những phát biểu sai đã soạn sẵn cho 45 câu C2 (`seeds/question-bank-misconceptions.data.ts`); câu sai kiểu khác vẫn có thể lọt. Số liệu và "tôi/mình/I/we" chỉ được cộng điểm ở câu hỏi về bản thân (OPENING, CV_DEEP_DIVE, DISCOVERY).'
                    }),
                    service('2. Quyết định bước tiếp', 'services/conversation/TurnDecider.ts', {
                      symbols: ['decideTurn', 'isGreyZone', 'isAiProbePriority'],
                      does: 'Chọn một trong 4 hướng: FOLLOW_UP (hỏi nối tiếp), NEXT (sang câu chính kế), CLOSING (hỏi câu kết), FINISH (kết thúc).',
                      how: [
                        'Vừa trả lời câu kết → FINISH.',
                        'Chỉ hỏi nối tiếp ở câu chính chưa được hỏi nối tiếp, khi còn lượt (< 3).',
                        'Câu trả lời ở "vùng xám" (độ phủ 20%–60%) → hỏi vào ý còn thiếu. Câu kỹ thuật: AI viết câu hỏi từ câu trả lời trước (nếu AI sống, còn < 2 lần), không được thì câu ngân hàng nhắm đúng ý còn thiếu, rồi mới tới câu mẫu. Câu mở đầu: câu ngân hàng trước.',
                        'Trả lời tốt (STRONG) → hỏi một câu đào sâu soạn sẵn (nếu câu đó có), không gọi AI.',
                        'Không hỏi nối tiếp: còn câu chính → NEXT, hết → CLOSING.'
                      ],
                      note: 'Trả lời quá kém (< 20%) hoặc "không biết" thì không hỏi nối tiếp: hỏi thêm cũng không giúp gì. Từ F-06 (30/11) trả lời tốt được hỏi đào sâu, giống người phỏng vấn thật tìm giới hạn của người giỏi.'
                    }),
                    group(
                      'FOLLOW_UP: hỏi nối tiếp',
                      [
                        service('Dựng câu nối tiếp', 'services/conversation/TurnPlanner.ts', {
                          symbols: ['buildFollowUp'],
                          does: 'Tạo câu hỏi nối tiếp theo nguồn đã chọn (AI / ngân hàng / mẫu), kèm lời dẫn đúng với nguồn thật; tăng bộ đếm câu nối tiếp.',
                          how: [
                            'AI lỗi / quá 12 giây (PROBE-1, trước là 6) → dùng câu ngân hàng nhắm ý còn thiếu (nếu có), rồi mới tới câu mẫu; không báo lỗi cho người dùng, nhưng ghi log `ai.probe_failed` (mã lý do + thời gian chờ, không có nội dung).',
                            'Ý chính dùng để đo câu trả lời tiếp theo: hỏi lại ý thiếu → mọi ý còn thiếu; đào sâu → không có ý chính (đo độ cụ thể).'
                          ],
                          note: 'Chỉ câu do AI viết mới được dẫn bằng "Mình hỏi thêm về điểm bạn vừa nêu"; câu soạn sẵn dẫn bằng "khía cạnh khác" / "đi sâu thêm một bước". Mã lý do log: `probeFailureReason` (AI_TIMEOUT / AI_DEPENDENCY_UNAVAILABLE / AI_RATE_LIMITED / AI_OUTPUT_INVALID).',
                          children: [
                            service('Câu nối tiếp có sẵn trong ngân hàng', 'services/conversation/TurnDecider.ts', {
                              symbols: ['pickGapFollowUp', 'pickBankFollowUp'],
                              does: 'Mỗi câu nối tiếp soạn sẵn ghi rõ nhắm vào ý chính nào (GAP) hoặc là câu đào sâu (DEEPEN). Chọn câu nhắm đúng ý còn thiếu nặng nhất.',
                              how: [
                                'Không câu nào nhắm ý còn thiếu → không dùng câu ngân hàng (tránh hỏi lại ý đã trả lời), chuyển sang AI / câu mẫu.',
                                'Dữ liệu cũ chưa gắn ý → chọn theo ngưỡng "dùng khi độ phủ dưới X" như trước.'
                              ],
                              note: 'Gắn ý nằm ở dữ liệu C2 (`question-bank-curated.data.ts`, tham số thứ 3 của `fu(...)`), lưu vào `purpose` + `targetKeyPointId`.'
                            }),
                            ai('AI probe (≤ 2 / phiên)', 'services/ai/interview-probe-prompt.ts', {
                              symbols: ['probeQuestionSafely', 'INTERVIEW_PROBE_PROMPT_VERSION'],
                              does: 'Nhờ AI viết MỘT câu hỏi nối tiếp ngắn dựa trên câu hỏi, câu trả lời và các ý còn thiếu; kiểm tra JSON trước khi dùng.',
                              note: 'Tối đa `MAX_AI_PROBES` (= 2) lần mỗi phiên để giữ chi phí; từ F-06 được ưu tiên trước câu soạn sẵn ở câu kỹ thuật. Gọi Gemini KHÔNG suy nghĩ (`thinkingBudget` 0, PROBE-1); chờ tối đa 12 giây. Sửa prompt thì tăng `INTERVIEW_PROBE_PROMPT_VERSION` (hiện `IPROBE-v1`).'
                            })
                          ]
                        })
                      ],
                      { does: 'Câu trả lời còn thiếu ý: hỏi thêm về đúng chỗ thiếu. Trả lời tốt: hỏi một câu đào sâu.' }
                    ),
                    group(
                      'NEXT: sang câu chính kế tiếp',
                      [
                        service('Chọn câu kế tiếp', 'services/conversation/TurnPlanner.ts', {
                          symbols: ['resolveNextMain', 'replan', 'realDifficultyChange'],
                          does: 'Lấy ô kế tiếp trong kế hoạch 5 chủ đề, điều chỉnh độ khó theo phong độ gần đây, rồi chọn câu thật cho ô đó.',
                          how: [
                            '`replan`: lấy trung bình độ phủ 2 câu gần nhất (quy ra thang 10). ≥ 8 → các câu còn lại khó hơn 1 bậc; ≤ 4 → dễ hơn 1 bậc. Tối đa 2 lần mỗi phiên, lệch tối đa ±2 bậc. Chủ đề mở đầu (giới thiệu bản thân) không được tính (F-07).',
                            '`realDifficultyChange`: lời dẫn chỉ báo "khó hơn / dễ hơn" khi câu kế tiếp thật sự khó / dễ hơn câu chính trước, cùng chiều với lần đổi độ khó.',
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
                          does: 'Câu nói của "người phỏng vấn" trước câu hỏi mới: ghi nhận trung tính câu trước, giới thiệu chủ đề tiếp, báo khi câu khó hơn / dễ hơn.',
                          how: [
                            'Câu ghi nhận trung tính, không khen chê giữa buổi (F-08); câu trả lời yếu / bỏ qua có lời nhẹ nhàng "Không sao…". Việc chuyển chủ đề chỉ do lời giới thiệu chủ đề nói (không lặp); trước câu kết chỉ "Cảm ơn bạn." rồi câu kết tự báo hết phần hỏi. Lời dẫn câu nối tiếp không bao giờ là một câu hỏi.',
                            'Thêm câu giới thiệu theo giai đoạn kế (kỹ thuật, tình huống, câu kết…) và gợi ý độ khó nếu vừa đổi.',
                            'Xoay vòng nhiều mẫu câu theo `seed` để đỡ lặp; có cả bản tiếng Anh và tiếng Việt.'
                          ]
                        })
                      ],
                      { does: 'Câu trả lời đủ (hoặc đã hỏi nối tiếp rồi): chuyển sang chủ đề chính tiếp theo trong kế hoạch.' }
                    ),
                    service('Dò kỹ năng được nhắc', 'services/discovery/DemonstratedSkillDetector.ts', {
                      symbols: ['detect'],
                      does: 'Dò kỹ năng (của câu hỏi và của CV) được nhắc trong câu trả lời, kèm số lần nhắc và độ sâu. Chỉ đo, chưa kết luận.',
                      how: [
                        'Dò bằng `SkillNormalizer` (không gọi AI). Đoạn ngắn dùng khớp exact / n-gram / fuzzy; đoạn dài hơn 80 ký tự chỉ khớp alias chính xác.',
                        'Độ sâu theo câu chứa kỹ năng: chỉ nêu tên 0,3, mô tả cách dùng 0,7, nói về sự cố / đánh đổi 1,0. Từ chỉ cách dùng so theo nguyên từ, bỏ qua "người dùng", "nội dung", "áp dụng", "ứng dụng".'
                      ],
                      note: 'Chỉ nhắc tên KHÔNG đủ để xác nhận kỹ năng; việc phân loại làm ở bước sau, khi đã biết chất lượng câu trả lời.'
                    }),
                    service('Phân loại kỹ năng theo câu trả lời', 'services/discovery/skill-evidence.ts', {
                      symbols: ['turnSkillEvidence', 'mergeSkillEvidence'],
                      does: 'Trả lời đạt + nhắc kỹ năng → CONFIRMED (HIDDEN nếu CV không ghi). Trả lời yếu / bỏ qua / có phát biểu sai → kỹ năng của câu hỏi INFLATED, dù có nhắc tên.',
                      how: [
                        'Kỹ năng CV lấy từ `conversation.cvSkillIds`, chụp lúc tạo phiên JD+CV. Phiên không có CV thì không có HIDDEN.',
                        'Kỹ năng ngoài câu hỏi chỉ được ghi khi câu có mô tả cách dùng (độ sâu ≥ 0,7), để bớt khớp nhầm từ thường.',
                        'Gộp cả phiên: một câu đạt (CONFIRMED / HIDDEN) thắng INFLATED; tín hiệu dùng cho bộ chọn câu ở lượt sau.'
                      ],
                      note: 'Vẫn là so từ khoá 0 token: câu nói sai kiểu chưa có trong danh sách "phát biểu sai hay gặp" vẫn có thể được tính là đạt.'
                    }),
                    group(
                      'FINISH: kết thúc',
                      [
                        service('Trả lời câu hỏi của ứng viên và chào kết', 'services/conversation/closing-responder.ts', {
                          symbols: ['respondToClosing', 'hasNoQuestion', 'ungroundedReply', 'FAREWELL'],
                          does: 'Ứng viên có hỏi thì người phỏng vấn trả lời dựa trên JD rồi chào kết; không hỏi gì thì chỉ chào kết.',
                          how: [
                            'Bấm "Không có câu hỏi" hoặc tin nhắn ngắn kiểu "không ạ", "dạ hết rồi, cảm ơn anh" → chỉ chào kết (0 token).',
                            'Còn lại → AI trả lời CHỈ từ thông tin JD (chức danh, cấp độ, kỹ năng bắt buộc, trách nhiệm, phúc lợi, địa điểm, hình thức); JD không nói thì AI nói thẳng là chưa có thông tin và gợi ý hỏi nhà tuyển dụng.',
                            'Hậu kiểm 0 token: lời AI có con số không có trong JD / câu hỏi (lương, quy mô đội bịa ra) hoặc nói về điểm số / đậu trượt → bỏ, dùng câu mẫu "chưa có thông tin". AI lỗi / quá 12 giây cũng vậy.',
                            'Lời cuối = [trả lời] + câu chào kết mẫu, lưu vào `interviewerReply` của câu kết (cùng transaction của lượt cuối) và trả `closingReply` cho client.'
                          ],
                          note: 'Phòng phỏng vấn hiện và đọc lời cuối (người phỏng vấn ảo đọc qua `part: FAREWELL`) rồi mới sang màn hình chờ chấm. Lỗi / bị chặn ghi log `ai.closing_reply_failed` (chỉ mã lý do).',
                          children: [
                            service('Thông tin JD được phép dùng', 'services/conversation/closing-facts.ts', {
                              symbols: ['loadClosingFacts'],
                              does: 'Gom thông tin JD cho AI: bản chụp JD của phiên, tên vị trí / cấp độ / công nghệ đã chọn, hồ sơ JD qua FitAssessment (trách nhiệm, phúc lợi, địa điểm).',
                              note: 'Đọc DB lỗi → dùng phần đã có; AI sẽ nói chưa có thông tin.'
                            }),
                            ai('AI trả lời câu hỏi cuối buổi', 'services/ai/interview-closing-prompt.ts', {
                              symbols: ['answerClosingSafely', 'compactFacts', 'INTERVIEW_CLOSING_PROMPT_VERSION'],
                              does: 'AI xác định có câu hỏi thật không và trả lời ngắn ≤ 80 từ mỗi ngôn ngữ, chỉ từ thông tin JD; cấm bịa thông tin công ty và nhận xét kết quả.',
                              note: 'Circuit `AI_CLOSING`, không suy nghĩ, chờ tối đa 12 giây. Sửa prompt thì tăng `INTERVIEW_CLOSING_PROMPT_VERSION` (hiện `ICLOSING-v1`).'
                            })
                          ]
                        }),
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
                      { does: 'Trả lời xong câu kết: người phỏng vấn trả lời câu hỏi của ứng viên (nếu có) và chào kết, rồi khoá phiên lại và gửi đi chấm điểm.' }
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
