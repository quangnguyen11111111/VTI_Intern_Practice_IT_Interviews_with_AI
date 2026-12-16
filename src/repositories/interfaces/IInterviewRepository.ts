// Tác dụng: Khai báo (interface) các hàm đọc/ghi dữ liệu phiên phỏng vấn, câu hỏi và câu trả lời. Bản
//   cài đặt thật nằm ở repositories/*.repository.ts, được gắn qua DI trong config/di.ts.
import { InterviewStatus } from '../../domain/interview/types';
import { InterviewSetupPayload, LocalizedContent, ScoreCheckFlag } from '../../domain/interview/types';

export interface InterviewPromptVersion {
  promptId: string;
  version: number;
  language: 'EN' | 'VI';
}

// CLARIFY-1: ban hien cho client cua mot lan hoi lai (khong co source de giao dien khong phu thuoc AI hay cau mau).
export interface ClarificationView {
  ask: string;
  reply: LocalizedContent;
  outcome: 'CLARIFIED' | 'DECLINED' | 'LIMIT';
  trigger: 'AUTO' | 'EXPLICIT';
  at: Date;
}

export function toClarificationViews(raw: unknown): ClarificationView[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((c: any) => ({ ask: c.ask, reply: c.reply, outcome: c.outcome, trigger: c.trigger, at: c.at }));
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
  // CLARIFY-1: cac lan ung vien hoi lai ve cau nay + loi lam ro (khong co y chinh / dap an).
  clarifications?: ClarificationView[];
  // CLOSE-1: chi o cau ket da tra loi: loi cuoi cua nguoi phong van (tra loi cau hoi cua ung vien + chao ket).
  interviewerReply?: LocalizedContent | null;
  // Phase 4: chi co khi phien COMPLETED va cau co y chinh: y da neu / con thieu (0 token, AnswerAssessor.keyPointReport).
  // Truoc khi cham xong KHONG tra (y chinh = dap an goi y).
  keyPointReview?: { covered: LocalizedContent[]; missing: LocalizedContent[]; misconception?: LocalizedContent[] } | null;
  // SCORE-1 (ADR 006): chi co khi phien COMPLETED: diem AI lech manh voi do phu y chinh 0 token -> co (khong doi diem).
  // null = khong lech hoac cau khong kiem duoc (khong co y chinh, cau ket, giai doan ca nhan, bo trong).
  scoreCheckFlag?: ScoreCheckFlag | null;
  createdAt: Date;
  updatedAt: Date;
}

// F-03: doi chieu CV voi buoi phong van (0 token), chi co khi phien COMPLETED va co chup ky nang CV.
export interface InterviewSkillEvidence {
  // CV ghi, da hoi, nhung chua cau tra loi nao dat.
  notShown: { skillId: string; name: LocalizedContent }[];
  // The hien qua cau tra loi dat nhung CV chua ghi.
  hidden: { skillId: string; name: LocalizedContent }[];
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
  // M2: phien bo do / ket thuc som (xem InterviewAbandonmentService).
  abandonedAt?: Date | null;
  abandonReason?: 'USER' | 'INACTIVE' | null;
  endedEarly?: boolean;
  setupData: InterviewSetupPayload;
  // Phien hoi thoai theo luot: ban rut gon cho client; null voi phien bai thi cu.
  conversation?: import('../../domain/interview/conversation').ConversationSummary | null;
  questions?: InterviewQuestionEntity[];
  skillEvidence?: InterviewSkillEvidence | null;
  dimensions?: { name: string; score: number; reasoning: string }[] | null;
  overallScore?: number | null;
  // C1: diem so bo 0 token khi AI cham loi (khong phai diem chinh thuc).
  provisionalEvaluation?: import('../../domain/interview/types').ProvisionalEvaluation | null;
  learningPath?: {
    topic: LocalizedContent;
    priority: string;
    suggestion: LocalizedContent;
  }[] | null;
  // M1: phien ban prompt that trong code da dung (vd evaluation 'SEC03-v4'); xem InterviewOperationProcessor.
  aiPromptVersions?: { generation?: string | null; evaluation?: string | null } | null;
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
  // M1 (25/11/2026): da go updateStatus/update/updateTokenUsage/updatePromptVersion/createQuestions/
  // updateQuestionAnswer/updateQuestionFeedback (chi luong cu dung). Ghi du lieu phien nam o luong Outbox.
}
