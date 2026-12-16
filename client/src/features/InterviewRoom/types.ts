// Tác dụng: Kiểu dữ liệu phòng phỏng vấn (câu hỏi, giai đoạn, nội dung song ngữ).
import type { ClarificationView } from '../../services/api/interviewApi';

export interface LocalizedContent {
  en: string;
  vi: string;
}

export interface Question {
  id?: string;
  _id?: string;
  order: number;
  difficulty: string | number;
  category?: string;
  content: LocalizedContent;
  candidateAnswer?: string;
  feedback?: LocalizedContent;
  score?: number;
  // Phien JD+CV: giai doan trong buoi phong van va nhan ngu canh ("Dự án: X", "Yêu cầu JD: Y").
  phase?: InterviewPhase | null;
  contextLabel?: LocalizedContent | null;
  source?: string | null;
  requirementId?: string | null;
  // Phien hoi thoai theo luot.
  kind?: QuestionKind | null;
  parentQuestionId?: string | null;
  interviewerLead?: LocalizedContent | null;
  askedAt?: string | null;
  answeredAt?: string | null;
  // CLARIFY-1: cac lan ung vien hoi lai ve cau nay + loi lam ro cua nguoi phong van.
  clarifications?: ClarificationView[];
  // CLOSE-1: chi o cau ket da tra loi: loi cuoi cua nguoi phong van (tra loi cau hoi cua ung vien + chao ket).
  interviewerReply?: LocalizedContent | null;
  // Phase 4: chi co khi phien da cham xong: y chinh da neu / con thieu (server tinh 0 token).
  // F-01 (30/11/2026): misconception = cac y co dau hieu noi sai (tap con cua missing).
  keyPointReview?: { covered: LocalizedContent[]; missing: LocalizedContent[]; misconception?: LocalizedContent[] } | null;
  // SCORE-1 (ADR 006): diem AI lech manh voi do phu y chinh 0 token -> ghi chu "nen xem lai" (khong doi diem).
  scoreCheckFlag?: 'AI_HIGH_NO_KEY_POINTS' | 'AI_LOW_ALL_KEY_POINTS' | null;
}

export type InterviewPhase = 'OPENING' | 'CV_DEEP_DIVE' | 'JD_TECHNICAL' | 'SCENARIO' | 'CLOSING';

// MAIN = chu de chinh, FOLLOW_UP = cau hoi noi tiep, CLOSING = cau ket (khong cham diem).
export type QuestionKind = 'MAIN' | 'FOLLOW_UP' | 'CLOSING';

export interface ConversationState {
  stage: 'MAIN' | 'CLOSING' | 'DONE';
  currentQuestionId: string | null;
  mainAsked: number;
  mainTotal: number;
  followUpsUsed: number;
  followUpsMax: number;
  clarificationsUsed?: number;
  clarificationsMax?: number;
  clarificationsPerQuestion?: number;
}

export interface AnswerState {
  questionId: string;
  candidateAnswer: string;
}

export interface ProvisionalEvaluationItem {
  questionId: string;
  score: number;
  quality: 'STRONG' | 'OK' | 'WEAK' | 'SKIPPED';
  missingKeyPoints: number;
}
export interface ProvisionalEvaluation {
  overallScore: number;
  items: ProvisionalEvaluationItem[];
  computedAt: string;
}

export interface SkillEvidenceItem {
  skillId: string;
  name: LocalizedContent;
}
// notShown = CV ghi, da hoi nhung chua cau nao tra loi dat; hidden = the hien qua cau tra loi dat ma CV chua ghi.
export interface SkillEvidence {
  notShown: SkillEvidenceItem[];
  hidden: SkillEvidenceItem[];
}

export interface InterviewSession {
  id?: string;
  _id?: string;
  status: string;
  version: number;
  createdAt?: string | Date;
  setupData: {
    jobPosition?: string;
    level?: string;
    techStacks?: string[];
    secondsPerQuestion?: number;
    fitAssessmentId?: string | null;
    mode?: 'TARGET' | 'CALIBRATED' | 'GAP_FOCUSED' | null;
    targetJobTitle?: string | null;
    strategy?: 'STANDARD' | 'ADAPTIVE';
    language?: 'VI' | 'EN';
    // 4.4: phien "Luyen chu de nay" — ky nang trong tam.
    focusSkillIds?: string[];
  };
  // Co gia tri = phien phong van hoi thoai theo luot; null = phien bai thi 5 cau cu.
  conversation?: ConversationState | null;
  questions?: Question[];
  dimensions?: { name: string; score: number; reasoning: string }[];
  overallScore?: number;
  // C1: FAILED + 'EVALUATION' = AI cham loi, cau tra loi van con, cham lai duoc; 'GENERATION' = khong phuc hoi.
  failedStage?: 'GENERATION' | 'EVALUATION' | null;
  safeErrorCode?: string | null;
  // M2: phien bo do / ket thuc som (chi cham phan da tra loi).
  abandonReason?: 'USER' | 'INACTIVE' | null;
  endedEarly?: boolean;
  // C1: diem so bo 0 token (do phu y chinh), chi co khi AI cham loi; KHONG phai diem chinh thuc.
  provisionalEvaluation?: ProvisionalEvaluation | null;
  // F-03: doi chieu CV voi buoi phong van (0 token); chi co khi phien COMPLETED co CV.
  skillEvidence?: SkillEvidence | null;
  learningPath?: {
    topic: LocalizedContent; 
    priority: string; 
    suggestion: LocalizedContent 
  }[];
}
