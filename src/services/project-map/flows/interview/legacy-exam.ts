// Tác dụng: Luồng "Phỏng vấn kiểu bài thi (luồng cũ)" trên sơ đồ: phòng thi 5 câu, tự lưu nháp, nộp một lần,
//   State pattern của phiên và InterviewService cũ (@deprecated). Mỗi bước có mô tả làm gì, làm thế nào.
import { FeatureFlowSpec } from '../../flow-spec';
import { apiClient, component, controller, domain, group, hook, model, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'legacy-exam',
  title: 'Phỏng vấn kiểu bài thi (luồng cũ)',
  group: 'INTERVIEW',
  summary:
    'Kiểu phỏng vấn có trước hội thoại theo lượt: hiện đủ 5 câu cùng lúc như một bài thi, người dùng làm theo thứ tự tuỳ ý, nháp được tự lưu, cuối cùng nộp một lần để chấm. Vẫn chạy được cho các phiên không phải ADAPTIVE. Phía server còn State pattern và `InterviewService` cũ (đã @deprecated theo ADR 003, chưa gỡ). Người mới chỉ cần đọc phần này khi sửa phiên cũ.',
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
                  does: 'Có `Idempotency-Key` → `InterviewWorkflowService.saveProgress`; không có → luồng cũ.',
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
                  does: 'Có `Idempotency-Key` → `InterviewWorkflowService.submitAnswers` (trả 202); không có → luồng cũ chấm đồng bộ.',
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
    group(
      'State pattern của phiên',
      [
        domain('Context giữ trạng thái', 'domain/interview/InterviewContext.ts', {
          symbols: ['InterviewContext'],
          does: 'Đối tượng bọc một phiên: giữ "trạng thái hiện tại" (một object State), số version, repository; mọi thao tác được chuyển cho State quyết định có hợp lệ không.',
          how: [
            '`generate()` / `submit()` gọi sang State hiện tại.',
            '`changeState(next)` ghi trạng thái mới vào DB (kèm kiểm tra version) rồi đổi object State.'
          ],
          note: 'State pattern = mỗi trạng thái là một class riêng, nên luật "trạng thái nào được làm gì" nằm gọn từng file thay vì một khối if/else lớn.'
        }),
        domain('PENDING', 'domain/interview/states/PendingState.ts', {
          symbols: ['PendingState'],
          does: 'Phiên vừa tạo, chưa có câu hỏi: cho phép "generate" và chuyển sang GENERATING.'
        }),
        domain('GENERATING', 'domain/interview/states/GeneratingState.ts', {
          symbols: ['GeneratingState'],
          does: 'Đang sinh câu hỏi: chặn mọi thao tác khác (nộp bài, sinh lại).'
        }),
        domain('IN_PROGRESS', 'domain/interview/states/InProgressState.ts', {
          symbols: ['InProgressState'],
          does: 'Đang làm bài: cho lưu tiến độ và nộp bài; có đường chấm đồng bộ dự phòng và lưu nhận xét từng câu.'
        }),
        domain('EVALUATING', 'domain/interview/states/EvaluatingState.ts', {
          symbols: ['EvaluatingState'],
          does: 'Đang chấm điểm: chặn mọi thao tác, chỉ chờ kết quả.'
        }),
        domain('COMPLETED', 'domain/interview/states/CompletedState.ts', {
          symbols: ['CompletedState'],
          does: 'Đã có kết quả: trạng thái cuối, không thao tác gì thêm.'
        }),
        domain('FAILED', 'domain/interview/states/FailedState.ts', {
          symbols: ['FailedState'],
          does: 'Sinh câu hỏi hoặc chấm điểm thất bại hẳn: phiên dừng ở đây và cho phép thử lại.'
        })
      ],
      { does: 'Vòng đời của một phiên: PENDING → GENERATING → IN_PROGRESS → EVALUATING → COMPLETED (hoặc FAILED).' }
    ),
    service('Luồng cũ (@deprecated)', 'services/interview/InterviewService.ts', {
      symbols: ['generateQuestions', 'submitAnswers', 'saveProgress'],
      does: 'Cách xử lý cũ: sinh câu / chấm điểm qua `InterviewContext` + job Agenda trực tiếp, không có Outbox. Chỉ chạy khi request KHÔNG có `Idempotency-Key`.',
      note: 'Đã thay bằng `InterviewWorkflowService` + Outbox (ADR 003). Không thêm tính năng mới vào đây; giữ lại để tương thích cho tới khi gỡ.'
    })
  ]
};
