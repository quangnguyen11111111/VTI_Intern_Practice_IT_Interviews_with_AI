// Tác dụng: Job `GENERATE_QUESTIONS`: nếu payload có `operationId` → gọi
//   `InterviewOperationProcessor.process` (luồng Outbox); ngược lại chạy luồng cũ qua InterviewContext +
//   AI provider.
import { IJobHandler } from '../IJobHandler';
import { inject, injectable } from 'tsyringe';
import { InterviewOperationProcessor } from '../../../services/interview/InterviewOperationProcessor';
import { IAiProvider } from '../../interview/types';
import { IInterviewRepository } from '../../../repositories/interfaces/IInterviewRepository';
import { InterviewContext } from '../../interview/InterviewContext';
import { IEventPublisher } from '../../events/IEventPublisher';
import { logger } from '../../../infrastructure/logging/logger';
import { generateSafely } from '../../../services/ai/prompt-security';
import {
  interviewJobData,
  operationJobData,
  resolveGenerationSetup,
} from '../../../services/ai/job-security';
import { mapLegacyDifficulty } from '../../../services/selection/difficulty-mapping';

type GenerateQuestionData =
  | { operationId: string; requestId?: string | null }
  | { interviewId: string; ownerId: string; requestId?: string | null };

@injectable()
export class GenerateQuestionJobHandler
  implements IJobHandler<GenerateQuestionData>
{
  public readonly name =
    'GENERATE_QUESTIONS';

  constructor(
    @inject(InterviewOperationProcessor)
    private readonly processorOrProvider: InterviewOperationProcessor | IAiProvider,
    @inject('IInterviewRepository')
    private readonly repository?: IInterviewRepository,
    @inject('IEventPublisher')
    private readonly eventPublisher?: IEventPublisher,
  ) {}

  async handle(data: GenerateQuestionData): Promise<void> {
    if ('operationId' in data) {
      const normalized = operationJobData(data);
      await (this.processorOrProvider as InterviewOperationProcessor).process(
        normalized.operationId,
        'GENERATE_QUESTIONS',
      );
      return;
    }

    const provider = this.processorOrProvider as IAiProvider;
    if (!this.repository) throw new Error('Interview repository is not configured');
    const normalized = interviewJobData(data);
    const repository = this.repository.forOwner(normalized.ownerId);
    logger.info('job.started', {
      jobName: this.name,
      resourceType: 'interview',
      resourceId: normalized.interviewId,
    });

    const session = await repository.findById(normalized.interviewId);
    if (!session || session.status !== 'GENERATING') {
      logger.warn('job.skipped', {
        jobName: this.name,
        resourceType: 'interview',
        resourceId: normalized.interviewId,
      });
      return;
    }

    try {
      const { data: generatedQuestions, audit } = await generateSafely(
        provider,
        await resolveGenerationSetup(session.setupData),
      );
      // Legacy Agenda path (ADR 003): Number difficulty (P2-10) replaced the
      // Easy/Medium/Hard string the AI provider still returns here.
      await repository.createQuestions(
        normalized.interviewId,
        generatedQuestions.map((question) => ({ ...question, difficulty: mapLegacyDifficulty(question.difficulty) }))
      );
      await repository.updateTokenUsage(normalized.interviewId, audit);

      const context = new InterviewContext(
        normalized.interviewId,
        repository,
        InterviewContext.createStateFromStatus(session.status),
        this.eventPublisher,
        session.version,
      );
      const { InProgressState } = await import('../../interview/states/InProgressState');
      await context.changeState(new InProgressState());
      logger.info('job.completed', {
        jobName: this.name,
        resourceType: 'interview',
        resourceId: normalized.interviewId,
      });
    } catch (error) {
      logger.error('job.failed', {
        jobName: this.name,
        resourceType: 'interview',
        resourceId: normalized.interviewId,
      });
      const context = new InterviewContext(
        normalized.interviewId,
        repository,
        InterviewContext.createStateFromStatus(session.status),
        this.eventPublisher,
        session.version,
      );
      const { FailedState } = await import('../../interview/states/FailedState');
      await context.changeState(new FailedState());
      throw error;
    }
  }
}
