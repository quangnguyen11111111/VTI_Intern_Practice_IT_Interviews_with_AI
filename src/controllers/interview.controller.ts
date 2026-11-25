// Tác dụng: Controller phỏng vấn: create, generate-from-jd, setup-suggestion, history, analytics, get,
//   SSE stream (subscribe `STATE_CHANGED`), generate/submit/progress (có `Idempotency-Key` →
//   InterviewWorkflowService, không có → InterviewService cũ), turns (ConversationService).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: routes/interview.route.ts.
 * Bảng rẽ nhánh chính:
 *   createSession / createSessionFromJD → InterviewService (tạo phiên PENDING).
 *   generateQuestions / submitAnswers / saveProgress → có header Idempotency-Key ? InterviewWorkflowService (Outbox, 202)
 *                                                     : InterviewService cũ (@deprecated, 200).
 *   answerTurn → ConversationService (phỏng vấn hội thoại).  streamStatus → SSE nghe InterviewEventBus.
 * Lưu ý: client hiện tại KHÔNG gửi Idempotency-Key cho /progress (tự lưu nháp phiên bài thi) nên nhánh cũ vẫn được dùng.
 * → Đọc tiếp: services/interview/InterviewWorkflowService.ts, services/conversation/ConversationService.ts.
 */
import { injectable, inject } from 'tsyringe';
import { Request, Response } from 'express';
import { InterviewWorkflowService } from '../services/interview/InterviewWorkflowService';
import { InterviewService } from '../services/interview/InterviewService';
import { InterviewSetupSuggestionService } from '../services/selection/InterviewSetupSuggestionService';
import { IEventPublisher } from '../domain/events/IEventPublisher';
import { ConversationService } from '../services/conversation/ConversationService';
import { AppError } from '../utils/AppError';
import { catchAsync } from '../utils/catch-async';

@injectable()
export class InterviewController {
  constructor(
    @inject(InterviewWorkflowService) private readonly workflowService: InterviewWorkflowService,
    @inject(InterviewService) private readonly interviewService: InterviewService,
    @inject('IEventPublisher') private eventPublisher?: IEventPublisher,
    @inject(InterviewSetupSuggestionService)
    private readonly setupSuggestionService?: InterviewSetupSuggestionService,
    @inject(ConversationService)
    private readonly conversationService?: ConversationService
  ) {}

  /**
   * POST /api/interviews/:id/turns
   * Phien hoi thoai: tra loi luot hien tai, nhan ngay cau hoi tiep theo (hoac ket thuc -> cham diem).
   */
  answerTurn = catchAsync(async (req: Request, res: Response): Promise<void> => {
    if (!this.conversationService) {
      throw new AppError('Conversation unavailable', 500, 'CONVERSATION_UNAVAILABLE');
    }
    const id = req.params.id as string;
    const { expectedVersion, questionId, candidateAnswer, skipped, inputMode } = req.body;
    const result = await this.conversationService.answerTurn(
      id,
      req.user!._id.toString(),
      req.get('Idempotency-Key') as string,
      expectedVersion,
      { questionId, candidateAnswer, skipped, inputMode }
    );
    res.status(200).json({ success: true, data: result });
  });

  /**
   * GET /api/interviews/setup-suggestion?fitAssessmentId=...
   * Goi y chuc danh/trinh do/cong nghe/che do tu JD+CV cho Buoc 4.
   */
  getSetupSuggestion = catchAsync(async (req: Request, res: Response): Promise<void> => {
    if (!this.setupSuggestionService) {
      throw new AppError('Setup suggestion unavailable', 500, 'SETUP_SUGGESTION_UNAVAILABLE');
    }
    const fitAssessmentId = req.query.fitAssessmentId as string;
    const data = await this.setupSuggestionService.suggest(fitAssessmentId, req.user!._id.toString());
    res.status(200).json({ success: true, data });
  });

  /**
   * GET /api/interviews/:id/stream
   * Stream interview state changes via SSE
   */
  streamStatus = async (req: Request, res: Response): Promise<void> => {
    const id = req.params.id as string;
    const actorId = req.user!._id.toString();
    // Resolve ownership before sending headers; Express 5 forwards rejected async handlers.
    const current = await this.interviewService.getInterviewSession(id, actorId);

    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const writeStatus = (status: string, version: number, updatedAt?: Date) => {
      res.write(`event: session.status\nid: ${version}\ndata: ${JSON.stringify({
        sessionId: id,
        status,
        version,
        updatedAt
      })}\n\n`);
    };

    writeStatus(current.status, current.version, current.updatedAt);

    if (current.status === 'COMPLETED' || current.status === 'FAILED') {
      res.end();
      return;
    }

    const listener = (payload: any) => {
      if (payload.interviewId === id) {
        writeStatus(payload.status, payload.version, payload.updatedAt);

        if (payload.status === 'COMPLETED' || payload.status === 'FAILED') {
          res.end();
        }
      }
    };

    const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 20_000);

    if (this.eventPublisher) {
      this.eventPublisher.subscribe('STATE_CHANGED', listener);
    }

    req.on('close', () => {
      clearInterval(heartbeat);

      if (this.eventPublisher) {
        this.eventPublisher.unsubscribe('STATE_CHANGED', listener);
      }

      res.end();
    });
  };

  /**
   * POST /api/interviews
   */
  createSession = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { jobPosition, level, techStacks, language, secondsPerQuestion, strategy, fitAssessmentId, mode, skipFitReport } = req.body;

    const setupData = {
      jobPosition,
      level,
      techStacks,
      language,
      secondsPerQuestion,
      strategy,
      fitAssessmentId,
      mode,
      skipFitReport
    };

    const session = await this.interviewService.createInterviewSession(
      setupData,
      req.user!._id.toString()
    );

    res.status(201).json({ success: true, data: session });
  });

  /**
   * POST /api/interviews/generate-from-jd
   */
  createSessionFromJD = catchAsync(async (req: Request, res: Response): Promise<void> => {
    if (!req.file) {
      throw new AppError('JD file is required', 400, 'JD_FILE_REQUIRED');
    }

    const { language, secondsPerQuestion, strategy } = req.body;
    const setupData = { language, secondsPerQuestion, strategy };

    try {
      const session = await this.interviewService.createInterviewSessionFromJD(
        setupData,
        req.file.buffer,
        req.file.mimetype,
        req.user!._id.toString(),
      );

      res.status(201).json({ success: true, data: session });
    } finally {
      req.file.buffer.fill(0);
      req.file = undefined;
    }
  });

  /**
   * GET /api/interviews/history
   */
  getHistory = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const userId = req.user?._id?.toString();

    if (!userId) {
      throw new AppError('Yêu cầu xác thực', 401, 'AUTH_UNAUTHORIZED');
    }

    const query = req.query as any;
    const result = await this.interviewService.getInterviewHistory(userId, query);

    res.status(200).json({ success: true, data: result });
  });

  /**
   * GET /api/interviews/analytics
   */
  getAnalytics = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const userId = req.user?._id?.toString();

    if (!userId) {
      throw new AppError('Yêu cầu xác thực', 401, 'AUTH_UNAUTHORIZED');
    }

    const query = req.query as any;
    const result = await this.interviewService.getInterviewAnalytics(
      userId,
      query
    );

    res.status(200).json({
      success: true,
      data: result
    });
  });

  /**
   * GET /api/interviews/:id
   */
  getSession = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = req.params.id as string;

    const session = await this.interviewService.getInterviewSession(
      id,
      req.user!._id.toString()
    );

    res.status(200).json({ success: true, data: session });
  });

  /**
   * POST /api/interviews/:id/generate
   */
  generateQuestions = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = req.params.id as string;
    const userId = req.user!._id.toString();
    const idempotencyKey = req.get('Idempotency-Key');

    if (!idempotencyKey) {
      const session = await this.interviewService.generateQuestions(id, userId);

      res.status(200).json({ success: true, data: session });
      return;
    }

    const result = await this.workflowService.generateQuestions(
      id,
      userId,
      idempotencyKey
    );

    res.status(202).json({ success: true, data: result });
  });

  /**
   * POST /api/interviews/:id/submit
   */
  submitAnswers = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = req.params.id as string;
    const { expectedVersion, answers } = req.body;
    const userId = req.user!._id.toString();
    const idempotencyKey = req.get('Idempotency-Key');

    if (!idempotencyKey || expectedVersion === undefined) {
      const session = await this.interviewService.submitAnswers(
        id,
        answers,
        userId
      );

      res.status(200).json({ success: true, data: session });
      return;
    }

    const result = await this.workflowService.submitAnswers(
      id,
      userId,
      idempotencyKey,
      expectedVersion,
      answers
    );

    res.status(202).json({ success: true, data: result });
  });

  /**
   * POST /api/interviews/:id/evaluation/retry (C1)
   * Cham lai phien da cham loi bang chinh ban nop cu. Chi co nhanh Outbox (bat buoc Idempotency-Key).
   */
  retryEvaluation = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const result = await this.workflowService.retryEvaluation(
      req.params.id as string,
      req.user!._id.toString(),
      req.get('Idempotency-Key') as string,
      req.body.expectedVersion
    );
    res.status(202).json({ success: true, data: result });
  });

  /**
   * POST /api/interviews/:id/progress
   */
  saveProgress = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = req.params.id as string;
    const { expectedVersion, answers } = req.body;
    const userId = req.user!._id.toString();

    if (expectedVersion === undefined) {
      const result = await this.interviewService.saveProgress(
        id,
        answers,
        userId
      );

      res.status(200).json({ success: true, data: result });
      return;
    }

    const result = await this.workflowService.saveProgress(
      id,
      userId,
      expectedVersion,
      answers
    );

    res.status(200).json({ success: true, data: result });
  });
}