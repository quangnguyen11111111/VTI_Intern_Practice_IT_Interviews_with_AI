// Tác dụng: Job `EVALUATE_ANSWERS`: nhận `operationId` từ OutboxDispatcher và uỷ quyền cho
//   InterviewOperationProcessor.process(operationId, 'SUBMIT_ANSWERS') (chấm điểm bằng AI).
// M1 (25/11/2026): đã gỡ nhánh cũ (payload { interviewId, ownerId } chạy qua State pattern).
import { IJobHandler } from '../IJobHandler';
import { inject, injectable } from 'tsyringe';
import { InterviewOperationProcessor } from '../../../services/interview/InterviewOperationProcessor';
import { operationJobData } from '../../../services/ai/job-security';

type EvaluateAnswersData = { operationId: string; requestId?: string | null };

@injectable()
export class EvaluateAnswersJobHandler implements IJobHandler<EvaluateAnswersData> {
  public readonly name = 'EVALUATE_ANSWERS';

  constructor(
    @inject(InterviewOperationProcessor)
    private readonly processor: InterviewOperationProcessor,
  ) {}

  async handle(input: EvaluateAnswersData): Promise<void> {
    // operationJobData kiểm tra payload chỉ chứa id hợp lệ (không nhận dữ liệu người dùng qua hàng đợi).
    const normalized = operationJobData(input);
    await this.processor.process(normalized.operationId, 'SUBMIT_ANSWERS');
  }
}
