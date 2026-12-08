// Tác dụng: Luồng "Outbox & job nền" trên sơ đồ: vì sao và bằng cách nào việc tốn thời gian (sinh câu hỏi, chấm điểm)
//   được ghi thành lệnh trong transaction, chuyển qua Outbox → Agenda → worker có lease / thử lại, rồi báo về client.
import { FeatureFlowSpec } from '../../flow-types';
import { domain, infra, job, model, service } from '../helpers';

export const flow: FeatureFlowSpec = {
  id: 'outbox-jobs',
  title: 'Outbox & job nền',
  group: 'SYSTEM',
  summary:
    'Mẫu thiết kế cho mọi việc tốn thời gian (gọi AI sinh câu hỏi, chấm điểm). Thay vì làm ngay trong request, server ghi "lệnh" (OperationRecord) và "việc cần làm" (OutboxEvent) trong CÙNG một transaction với thay đổi trạng thái phiên, rồi trả 202 ngay. Dispatcher chuyển việc sang hàng đợi Agenda, worker xử lý (có khoá theo thời hạn, thử lại khi lỗi tạm thời), xong thì báo client qua SSE. Lợi ích: không mất lệnh khi server sập, không xử lý trùng, request không bị treo chờ AI. Xem ADR 003.',
  children: [
    service('Ghi lệnh trong transaction', 'services/interview/InterviewWorkflowService.ts', {
      symbols: ['transaction', 'enqueueEvaluation', 'canonicalize'],
      does: 'Các hàm dùng chung để ghi lệnh an toàn: chạy transaction, tạo lệnh chấm điểm, và "chuẩn hoá" request thành chuỗi cố định để băm làm dấu vân tay chống trùng.',
      how: [
        'Client gửi header `Idempotency-Key`; server lưu bản băm của khoá + dấu vân tay (hash của nội dung request đã `canonicalize`).',
        'Gửi lại cùng khoá + cùng nội dung → trả kết quả cũ; cùng khoá khác nội dung → 409.',
        'Đổi trạng thái phiên bằng "so-và-đổi" theo `version` (khoá lạc quan): version không khớp nghĩa là có người sửa trước → 409.'
      ],
      children: [
        model('OperationRecord', 'models/operation-record.model.ts', {
          symbols: ['OperationRecordModel'],
          does: 'Một dòng cho mỗi thao tác nền: loại (sinh câu / chấm điểm), phiên đích, khoá chống trùng, trạng thái PENDING → PROCESSING → COMPLETED / FAILED, số lần thử.'
        }),
        model('OutboxEvent', 'models/outbox-event.model.ts', {
          symbols: ['OutboxEventModel'],
          does: 'Một dòng "cần đẩy job này đi": ghi cùng transaction với OperationRecord, nên không bao giờ có lệnh mà thiếu việc (hoặc ngược lại).'
        })
      ]
    }),
    infra('Dispatcher: lease & đẩy job', 'infrastructure/jobs/OutboxDispatcher.ts', {
      symbols: ['dispatchOnce', 'recoverStalledPublications'],
      does: 'Mỗi giây lấy tối đa 20 sự kiện Outbox đang chờ, "nhận khoá" từng cái trong 30 giây rồi đẩy thành job Agenda; sự kiện bị kẹt quá hạn thì lấy lại.',
      how: [
        '"Lease" (khoá có thời hạn): chỉ server đang giữ khoá được xử lý; server chết thì hết 30 giây sự kiện tự mở khoá cho server khác.',
        'Đẩy thất bại thì hẹn lần sau, tối đa 10 lần.',
        '`recoverStalledPublications` dọn các sự kiện đã nhận khoá nhưng không hoàn tất.'
      ],
      children: [
        infra('Agenda (lưu trên Mongo)', 'infrastructure/jobs/AgendaJobScheduler.ts', {
          symbols: ['enqueue'],
          does: 'Tạo job trong hàng đợi Agenda (cũng lưu trong MongoDB); Agenda gọi đúng handler khi tới lượt.',
          children: [
            job('GENERATE_QUESTIONS', 'domain/jobs/handlers/GenerateQuestionJobHandler.ts', {
              symbols: ['handle'],
              does: 'Job sinh câu hỏi: có `operationId` → `InterviewOperationProcessor.process(id, "GENERATE_QUESTIONS")`.',
              note: 'Chi tiết xem chức năng "Sinh câu hỏi cho phiên".'
            }),
            job('EVALUATE_ANSWERS', 'domain/jobs/handlers/EvaluateAnswersJobHandler.ts', {
              symbols: ['handle'],
              does: 'Job chấm điểm: có `operationId` → `InterviewOperationProcessor.process(id, "SUBMIT_ANSWERS")`.',
              note: 'Chi tiết xem chức năng "Chấm điểm & xem kết quả".'
            }),
            job('TAXONOMY_PROPOSAL_SCAN (24h)', 'domain/jobs/handlers/TaxonomyProposalJobHandler.ts', {
              symbols: ['handle'],
              does: 'Job lặp 24 giờ (không qua Outbox): đề xuất kỹ năng mới từ các từ không khớp trong CV / JD.',
              note: 'Chi tiết xem chức năng "Admin: cây kỹ năng".'
            }),
            job('RETENTION_DRY_RUN (24h)', 'domain/jobs/handlers/RetentionDryRunJobHandler.ts', {
              symbols: ['handle'],
              does: 'Job lặp 24 giờ (M3): đếm số phiên đã quá hạn xoá nội dung / xoá hẳn theo chính sách lưu trữ, ghi log số đếm. Không xoá gì.',
              note: 'Gọi `runRetentionBatch({ dryRun: true })`; lỗi chỉ ghi log `retention.failed`, không làm sập hàng đợi.'
            })
          ]
        })
      ]
    }),
    service('Worker xử lý operation', 'services/interview/InterviewOperationProcessor.ts', {
      symbols: ['process', 'handleProviderFailure', 'finishAccounting'],
      does: 'Người làm việc thật: nhận khoá thao tác, làm (sinh câu / chấm điểm), ghi kết quả; lỗi thì quyết định thử lại hay dừng hẳn; luôn ghi lại token đã dùng.',
      how: [
        'Nhận khoá thao tác 180 giây (`leaseToken`, luôn dài hơn tổng thời gian gọi AI 150 giây); chỉ người giữ khoá mới được ghi kết quả.',
        '`handleProviderFailure`: lỗi tạm thời (AI quá tải, timeout) và chưa quá 3 lần → hẹn lại sau thời gian tăng dần (2^n) + ngẫu nhiên; còn lại → FAILED, trả suất quota, phát `STATE_CHANGED`.',
        '`finishAccounting`: chốt sổ hạn mức của thao tác (RESERVED → SETTLED) kèm lượng token AI đã dùng.'
      ],
      children: [
        service('Chuẩn hoá payload job', 'services/ai/job-security.ts', {
          symbols: ['operationJobData'],
          does: 'Kiểm tra dữ liệu job lấy từ hàng đợi đúng khuôn (VD `operationId` là ObjectId hợp lệ) trước khi dùng; không tin dữ liệu chỉ vì nó nằm trong DB.'
        }),
        infra('Event bus in-process', 'infrastructure/events/InterviewEventBus.ts', {
          symbols: ['InterviewEventBus'],
          does: 'Kênh phát / nhận sự kiện trong cùng tiến trình: worker phát `STATE_CHANGED`, controller SSE nghe và đẩy xuống trình duyệt.',
          note: 'Chỉ trong một tiến trình; client có polling dự phòng nên vẫn thấy cập nhật khi chạy nhiều server.'
        })
      ]
    }),
    domain('Interface job', 'domain/jobs/IJobHandler.ts', {
      does: 'Hợp đồng của một job: có `name` và hàm `handle(data)`. Thêm job mới thì viết class theo interface này và đăng ký trong `server.ts`.'
    }),
    domain('Interface scheduler', 'domain/jobs/IJobScheduler.ts', {
      does: 'Hợp đồng của bộ lập lịch (đăng ký handler, đẩy job, job lặp, bắt đầu / dừng); Agenda là bản cài đặt hiện tại, có thể thay mà không sửa nơi dùng.'
    })
  ]
};
