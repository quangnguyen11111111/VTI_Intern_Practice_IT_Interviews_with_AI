// Tác dụng: Luồng "Phỏng vấn kiểu bài thi (5 câu, nộp một lần)" trên sơ đồ: phòng thi 5 câu, tự lưu nháp,
//   nộp một lần qua Outbox, và vòng đời trạng thái phiên (CAS theo version). Mỗi bước có mô tả làm gì, làm thế nào.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, domain, hook, model, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'legacy-exam',
  title: 'Phỏng vấn kiểu bài thi (5 câu, nộp một lần)',
  group: 'INTERVIEW',
  summary:
    'Kiểu phỏng vấn có trước hội thoại theo lượt: hiện đủ 5 câu cùng lúc như một bài thi, người dùng làm theo thứ tự tuỳ ý, nháp được tự lưu, cuối cùng nộp một lần để chấm. Dùng cho các phiên không phải ADAPTIVE và đi cùng luồng Outbox như hội thoại. Từ 25/11/2026 (M1) đã gỡ State pattern và nhánh xử lý cũ không có Idempotency-Key; vòng đời phiên nay được đảm bảo bằng điều kiện CAS trong transaction (ô cuối).',
  children: [
    component('Phòng thi 5 câu', 'features/InterviewRoom/InterviewRoom.tsx', {
      symbols: ['InterviewRoom'],
      does: 'Bộ chọn phòng: đang tải / đang sinh câu / đang chấm thì hiện màn hình chờ; phiên có `conversation` → phòng chat; không có → phòng thi 5 câu.',
      how: [
        'Dùng `useInterviewSession` lấy phiên và trạng thái.',
        'Lỗi tải phiên thì hiện thông báo + nút về trang chủ.',
        'Phòng thi hiện từng câu, thanh tiến độ, danh sách số câu, đồng hồ, nút nộp bài.'
      ],
      children: [
        component('Chuyển nhanh giữa các câu', 'features/InterviewRoom/components/QuestionNavigator.tsx', {
          symbols: ['QuestionNavigator'],
          does: 'Dãy nút số câu 1–5; câu đã trả lời được đánh dấu, bấm để nhảy tới câu đó.'
        }),
        component('Thanh tiến độ', 'features/InterviewRoom/components/ProgressBar.tsx', {
          symbols: ['ProgressBar'],
          does: 'Thanh hiển thị đã trả lời bao nhiêu / tổng số câu.'
        }),
        hook('Tự lưu nháp', 'features/InterviewRoom/hooks/useAutosave.ts', {
          symbols: ['useAutosave'],
          does: 'Mỗi lần gõ: lưu ngay vào sessionStorage; ngừng gõ 2 giây thì gửi tiến độ lên server để không mất bài khi đổi máy / tải lại.',
          children: [
            route('interview.route.ts', '/interviews', 'POST', '/:id/progress', {
              does: 'Cửa vào lưu nháp các câu trả lời (chưa nộp).',
              children: [
                controller('Lưu tiến độ', 'controllers/interview.controller.ts', {
                  symbols: ['saveProgress'],
                  does: 'Bắt buộc `expectedVersion` (validator), gọi `InterviewWorkflowService.saveProgress`.',
                  children: [
                    service('Lưu tiến độ', 'services/interview/InterviewWorkflowService.ts', {
                      symbols: ['saveProgress'],
                      does: 'Ghi các câu trả lời nháp, chỉ khi phiên còn IN_PROGRESS và `version` khớp; thành công thì tăng `version`.',
                      how: [
                        'Sai trạng thái / sai version → 409 (VD: đang mở hai tab).',
                        'Tăng `version` bằng so-và-đổi, rồi `bulkWrite` câu trả lời vào từng câu hỏi trong cùng transaction.'
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        }),
        apiClient('Nộp bài', 'services/api/interviewApi.ts', {
          symbols: ['submitInterview'],
          does: 'Gửi POST /interviews/:id/submit với toàn bộ câu trả lời, kèm `Idempotency-Key` cố định cho thao tác nộp của phiên.',
          children: [
            route('interview.route.ts', '/interviews', 'POST', '/:id/submit', {
              does: 'Cửa vào nộp bài: đăng nhập → vai trò → chủ phiên → kiểm tra bài nộp → giới hạn tần suất nộp → controller.',
              children: [
                validator('Kiểm tra bài nộp', 'validators/interview.validator.ts', {
                  symbols: ['interviewSubmitSchema'],
                  does: 'Kiểm tra `expectedVersion`, danh sách câu trả lời (id câu hỏi + nội dung, giới hạn độ dài) và header chống trùng.'
                }),
                controller('Nộp bài', 'controllers/interview.controller.ts', {
                  symbols: ['submitAnswers'],
                  does: 'Bắt buộc `Idempotency-Key` + `expectedVersion` (validator), gọi `InterviewWorkflowService.submitAnswers` và trả 202.',
                  children: [
                    service('Ghi lệnh chấm vào Outbox', 'services/interview/InterviewWorkflowService.ts', {
                      symbols: ['submitAnswers'],
                      does: 'Kiểm tra nộp đủ đúng `QUESTION_COUNT` câu của phiên, rồi trong transaction đưa lệnh chấm vào Outbox và chuyển phiên sang EVALUATING.',
                      how: [
                        'Chống trùng như các thao tác khác (khoá + dấu vân tay request).',
                        'Số câu hỏi và số câu nộp phải đúng bằng `QUESTION_COUNT`, id phải khớp.',
                        'Gọi `enqueueEvaluation` (dùng chung với lượt cuối của hội thoại), rồi IN_PROGRESS → EVALUATING theo `version`.'
                      ],
                      note: 'Từ đây trở đi giống hệt chức năng "Chấm điểm & xem kết quả".'
                    }),
                    model('Bài nộp', 'models/interview-submission.model.ts', {
                      symbols: ['InterviewSubmissionModel'],
                      does: 'Collection lưu bản nộp: các câu trả lời, phiên bản bài nộp, thao tác chấm tương ứng, trạng thái.'
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    }),
    domain('Vòng đời phiên (CAS theo version)', 'domain/interview/types.ts', {
      symbols: ['InterviewStatus'],
      does: 'PENDING → GENERATING → IN_PROGRESS → EVALUATING → COMPLETED (hoặc FAILED); phiên chấm lỗi FAILED → EVALUATING khi chấm lại.',
      how: [
        'Mỗi lần đổi trạng thái là một câu `updateOne({ _id, status: cũ, version }, { status: mới, $inc: version })` trong transaction; khác 1 dòng được sửa → 409 STATE_CONFLICT.',
        'Ghi chú ở `InterviewStatus` liệt kê đúng hàm thực hiện từng bước chuyển (WorkflowService, OperationProcessor, ConversationService).'
      ],
      note: 'Thay cho State pattern cũ (ADR 002 → ADR 003): object trạng thái trong bộ nhớ không chống được hai request ghi đồng thời, điều kiện CAS trong DB thì chống được.'
    })
  ]
};
