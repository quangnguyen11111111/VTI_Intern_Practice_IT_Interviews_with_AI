// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu phiên phỏng vấn, câu hỏi và câu trả lời. Bản
//   cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { InterviewStatus } from '../../domain/interview/IInterviewState';
import { InterviewSetupPayload, LocalizedContent } from '../../domain/interview/types';

export interface InterviewPromptVersion {
  promptId: string;
  version: number;
  language: 'EN' | 'VI';
}

export interface InterviewQuestionEntity {
  id: string;
  sessionId: string;
  order: number;
  difficulty: string | number;
  content: LocalizedContent;
  candidateAnswer: string | null;
  answerVersion?: number;
  feedback: LocalizedContent | null;
  score: number | null;
  // Phien JD+CV: giai doan va nhan ngu canh hien cho ung vien (khong lo expectedKeyPoints).
  phase?: string | null;
  contextLabel?: LocalizedContent | null;
  source?: string | null;
  requirementId?: string | null;
  // Phien hoi thoai theo luot (khong lo followUps/expectedKeyPoints/localCoverage).
  kind?: string | null;
  parentQuestionId?: string | null;
  interviewerLead?: LocalizedContent | null;
  askedAt?: Date | null;
  answeredAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface InterviewEntity {
  id: string;
  userId?: string;
  status: InterviewStatus;
  version: number;
  rubricVersion: number;
  submissionVersion: number;
  activeOperationId?: string | null;
  safeErrorCode?: string | null;
  // C1: FAILED + EVALUATION = cham loi, cham lai duoc; FAILED + GENERATION = khong phuc hoi.
  failedStage?: 'GENERATION' | 'EVALUATION' | null;
  setupData: InterviewSetupPayload;
  // Phien hoi thoai theo luot: ban rut gon cho client; null voi phien bai thi cu.
  conversation?: import('../../domain/interview/conversation').ConversationSummary | null;
  questions?: InterviewQuestionEntity[];
  dimensions?: { name: string; score: number; reasoning: string }[] | null;
  overallScore?: number | null;
  // C1: diem so bo 0 token khi AI cham loi (khong phai diem chinh thuc).
  provisionalEvaluation?: import('../../domain/interview/types').ProvisionalEvaluation | null;
  learningPath?: {
    topic: LocalizedContent;
    priority: string;
    suggestion: LocalizedContent;
  }[] | null;
  promptVersions?: {
    generation?: InterviewPromptVersion;
    evaluation?: InterviewPromptVersion;
    learningPath?: InterviewPromptVersion;
  };
  metadata?: import('../../domain/interview/types').AiUsageMetadata;
  createdAt: Date;
  updatedAt: Date;
  terminalAt?: Date;
  contentPurgeAt?: Date;
  recordPurgeAt?: Date;
}

export interface IInterviewRepository {
  forOwner(ownerId: string): IInterviewRepository;
  getOwnerId(): string;
  create(data: InterviewSetupPayload, userId?: string): Promise<InterviewEntity>;
  findById(id: string): Promise<InterviewEntity | null>;
  updateStatus(
    id: string,
    status: InterviewStatus,
    expectedStatus?: InterviewStatus,
    expectedVersion?: number
  ): Promise<number | null>;
  update(id: string, data: Partial<InterviewEntity>): Promise<void>;
  updateTokenUsage(
    id: string,
    usage: import('../../domain/interview/types').AiUsageMetadata,
  ): Promise<void>;
  updatePromptVersion(
    id: string,
    type: 'generation' | 'evaluation' | 'learningPath',
    promptVersion: InterviewPromptVersion,
  ): Promise<void>;

  createQuestions(
    sessionId: string,
    questions: Omit<
      InterviewQuestionEntity,
      'id' | 'sessionId' | 'createdAt' | 'updatedAt' | 'candidateAnswer' | 'feedback' | 'score'
    >[],
  ): Promise<InterviewQuestionEntity[]>;
  updateQuestionAnswer(questionId: string, answer: string, sessionId?: string): Promise<void>;
  updateQuestionFeedback(
    questionId: string,
    feedback: LocalizedContent,
    score: number,
    sessionId?: string,
  ): Promise<void>;
}
