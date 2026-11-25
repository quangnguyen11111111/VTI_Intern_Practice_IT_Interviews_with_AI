// Tác dụng: Job `GENERATE_QUESTIONS`: nhận `operationId` từ OutboxDispatcher và uỷ quyền cho
//   InterviewOperationProcessor.process(operationId, 'GENERATE_QUESTIONS') (ngân hàng câu hỏi + AI dự phòng).
// M1 (25/11/2026): đã gỡ nhánh cũ (payload { interviewId, ownerId } chạy qua State pattern).
import { IJobHandler } from '../IJobHandler';
import { inject, injectable } from 'tsyringe';
import { InterviewOperationProcessor } from '../../../services/interview/InterviewOperationProcessor';
import { operationJobData } from '../../../services/ai/job-security';

type GenerateQuestionData = { operationId: string; requestId?: string | null };

@injectable()
export class GenerateQuestionJobHandler implements IJobHandler<GenerateQuestionData> {
  public readonly name = 'GENERATE_QUESTIONS';

  constructor(
    @inject(InterviewOperationProcessor)
    private readonly processor: InterviewOperationProcessor,
  ) {}

  async handle(data: GenerateQuestionData): Promise<void> {
    // operationJobData kiểm tra payload chỉ chứa id hợp lệ (không nhận dữ liệu người dùng qua hàng đợi).
    const normalized = operationJobData(data);
    await this.processor.process(normalized.operationId, 'GENERATE_QUESTIONS');
  }
}
