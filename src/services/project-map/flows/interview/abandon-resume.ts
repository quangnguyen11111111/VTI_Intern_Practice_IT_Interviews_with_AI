// Tác dụng: Luồng "Bỏ dở / kết thúc sớm / tiếp tục phiên" trên sơ đồ (M2): nút "Kết thúc buổi" trong phòng phỏng vấn,
//   POST /interviews/:id/abandon (bỏ phiên hoặc chấm phần đã trả lời), job đóng phiên quá lâu không hoạt động, nút "Tiếp tục" ở lịch sử.
import { FeatureFlowSpec } from '../../flow-types';
import { apiClient, component, controller, domain, hook, job, repository, route, service, validator } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'abandon-resume',
  title: 'Bỏ dở / kết thúc sớm / tiếp tục phiên',
  group: 'INTERVIEW',
  summary:
    'Trước M2 phiên đang làm dở tồn tại mãi ở IN_PROGRESS: lịch sử đầy phiên dở và không bao giờ tới mốc xoá dữ liệu. Nay người dùng có thể bấm "Kết thúc buổi": bỏ phiên (ABANDONED, không điểm) hoặc, nếu là phiên hội thoại đã trả lời ≥ 2 câu chính, chấm phần đã trả lời. Phiên không hoạt động quá 24 giờ được job tự đóng. Phiên còn dở thì ở lịch sử có nút "Tiếp tục" (câu trả lời đã lưu trên server).',
  children: [
    component('Nút "Kết thúc buổi"', 'features/InterviewRoom/components/AbandonSessionControl.tsx', {
      symbols: ['AbandonSessionControl'],
      does: 'Nút trên đầu phòng phỏng vấn mở hộp xác nhận: "Bỏ phiên, không chấm", "Chấm phần đã trả lời" (chỉ khi đủ 2 câu chính) hoặc "Tiếp tục phỏng vấn".',
      how: [
        'Phòng hội thoại đếm số câu CHÍNH đã trả lời có nội dung; phòng bài thi không có lựa chọn chấm (nộp bài với câu trống là đủ).',
        'Bỏ phiên xong → về /history; chấm sớm xong → màn hình chờ chấm điểm rồi tự sang trang kết quả.'
      ],
      note: 'Hộp xác nhận nói rõ lượt phỏng vấn trong ngày đã dùng KHÔNG được hoàn (AI đã sinh câu hỏi thật).',
      children: [
        apiClient('API bỏ phiên', 'services/api/interviewApi.ts', {
          symbols: ['abandonSession'],
          does: 'Gọi POST /interviews/:id/abandon với `expectedVersion`, `evaluateAnswered` và Idempotency-Key.',
          how: ['Khoá gắn với version + lựa chọn: bấm lại khi mất mạng dùng lại khoá cũ, không tạo lệnh thứ hai.'],
          children: [
            route('interview.route.ts', '/interviews', 'POST', '/:id/abandon', {
              does: 'Cửa vào bỏ phiên: đăng nhập, đúng chủ phiên, kiểm tra body + header, giới hạn tần suất chung với lưu nháp.',
              children: [
                validator('Kiểm tra yêu cầu', 'validators/interview.validator.ts', {
                  symbols: ['interviewAbandonSchema'],
                  does: 'Bắt buộc `expectedVersion` (số nguyên ≥ 0) và header Idempotency-Key; `evaluateAnswered` mặc định false; trường lạ → 400.'
                }),
                controller('Bỏ phiên', 'controllers/interview.controller.ts', {
                  symbols: ['abandonSession'],
                  does: 'Gọi service; trả 200 khi bỏ phiên, 202 khi đã đưa lệnh chấm điểm vào hàng đợi; log `interview.abandoned` (chỉ mã lý do).',
                  children: [
                    service('Bỏ phiên / kết thúc sớm', 'services/interview/InterviewAbandonmentService.ts', {
                      symbols: ['abandon'],
                      does: 'Trong một transaction: chống gửi lặp, kiểm tra trạng thái được bỏ (PENDING / IN_PROGRESS) và version, rồi bỏ phiên hoặc đưa các câu đã trả lời đi chấm.',
                      how: [
                        'Cùng Idempotency-Key + cùng nội dung → trả lại kết quả cũ; cùng khoá khác nội dung → 409 IDEMPOTENCY_CONFLICT.',
                        'GENERATING / EVALUATING → 409 INTERVIEW_NOT_ABANDONABLE: worker đang chạy, bỏ giữa chừng sẽ để lại lệnh Outbox mồ côi.',
                        'Bỏ phiên: CAS {status, version} → ABANDONED, ghi `abandonedAt`, `abandonReason: USER`, mốc xoá nội dung 30 ngày / bản ghi 365 ngày; biên nhận ABANDON_SESSION chỉ để chống gửi lặp.',
                        'Chấm sớm: chỉ phiên hội thoại, ≥ 2 câu chính đã trả lời; lấy các câu MAIN + FOLLOW_UP đã trả lời (bỏ câu đang hỏi dở) → `enqueueEvaluation` → CAS IN_PROGRESS → EVALUATING, `endedEarly: true`.'
                      ],
                      note: 'Phiên kết thúc sớm vẫn chấm bằng cùng công thức (scoring.ts) nhưng chỉ trên số câu thực tế, nên KHÔNG tính vào analytics xu hướng.',
                      children: [
                        domain('Ngưỡng chấm sớm', 'domain/interview/constants.ts', {
                          symbols: ['MIN_MAIN_ANSWERS_FOR_EARLY_EVALUATION'],
                          does: 'Số câu chính tối thiểu (2) để được chấm phần đã trả lời: 1 câu không đủ để nhận xét cả buổi.'
                        }),
                        service('Đưa lệnh chấm vào Outbox', 'services/interview/InterviewWorkflowService.ts', {
                          symbols: ['enqueueEvaluation'],
                          does: 'Dùng chung với nộp bài và lượt cuối hội thoại: OperationRecord + bản nộp + giữ chỗ quota chấm + OutboxEvent trong cùng transaction.',
                          how: ['Worker chấm như phiên thường: processor chỉ chấm các câu có trong bản nộp.']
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
    job('Job đóng phiên không hoạt động', 'domain/jobs/handlers/InterviewInactivityJobHandler.ts', {
      symbols: ['InterviewInactivityJobHandler'],
      does: 'Mỗi giờ đóng các phiên PENDING / IN_PROGRESS không hoạt động quá INTERVIEW_INACTIVITY_HOURS (mặc định 24), log số phiên đã đóng.',
      how: ['Tên job INTERVIEW_INACTIVITY_SWEEP, đăng ký và lên lịch ở server.ts; lỗi chỉ ghi log, giờ sau chạy lại.'],
      children: [
        service('Quét và đóng phiên', 'services/interview/InterviewAbandonmentService.ts', {
          symbols: ['expireInactive'],
          does: 'Tìm tối đa 200 phiên có `updatedAt` cũ hơn ngưỡng, rồi CAS từng phiên theo version → ABANDONED (`abandonReason: INACTIVE`).',
          how: [
            'CAS riêng từng phiên: người dùng vừa trả lời đúng lúc job chạy thì version đã đổi, CAS trượt, phiên giữ nguyên.',
            'Còn nhiều hơn 200 phiên thì lần chạy giờ sau đóng tiếp.'
          ]
        })
      ]
    }),
    component('Nút "Tiếp tục" ở lịch sử', 'features/InterviewHistory/HistoryTable.tsx', {
      symbols: ['HistoryTable'],
      does: 'Phiên IN_PROGRESS hiện nút "Tiếp tục" mở lại phòng; phiên ABANDONED hiện "Đã bỏ dở" (hoặc "Tự đóng") và không mở lại được.',
      how: ['Phiên kết thúc sớm ghi "Hoàn thành (kết thúc sớm)".'],
      children: [
        hook('Mở lại phòng', 'features/InterviewRoom/hooks/useInterviewSession.ts', {
          symbols: ['useInterviewSession'],
          does: 'Tải lại phiên từ server: câu hỏi, câu trả lời đã lưu, câu đang hỏi. Phiên ABANDONED → báo "đã bỏ phiên" thay vì vào phòng.'
        })
      ]
    }),
    repository('Analytics bỏ phiên kết thúc sớm', 'repositories/interview.repository.ts', {
      symbols: ['getAnalytics'],
      does: 'Chỉ tính phiên COMPLETED đủ buổi: thêm điều kiện `endedEarly ≠ true` vì phiên chấm 2–4 câu không so sánh được với phiên đủ 5 chủ đề.'
    })
  ]
};
