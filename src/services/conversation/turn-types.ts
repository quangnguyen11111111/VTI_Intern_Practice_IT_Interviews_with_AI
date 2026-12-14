// Tác dụng: kiểu dữ liệu của một lượt hội thoại: đầu vào `TurnInput`, kết quả trả client `TurnResponse`, kết quả
//   quyết định lượt `PlannedNext` (dùng chung giữa ConversationService, TurnPlanner, turn-store).
import { AiUsageMetadata } from '../../domain/interview/types';
import { ConversationState, ConversationSummary } from '../../domain/interview/conversation';
import { IInterviewQuestionFollowUp } from '../../models/interview-question.model';
import { ClarificationView, InterviewQuestionEntity } from '../../repositories/interfaces/IInterviewRepository';
import { SelectedQuestion } from '../selection/types';
import { ClarificationIntent } from './clarification-detector';
import { Line } from './interviewer-lines';
import { TurnDecision } from './TurnDecider';

export interface TurnInput {
  questionId: string;
  candidateAnswer?: string;
  skipped?: boolean;
  // P4-21: cach nhap cau tra loi; chi luu de thong ke.
  inputMode?: 'TEXT' | 'VOICE' | 'MIXED';
  // CLARIFY-1: AUTO (mac dinh) = server tu nhan ra cau hoi lai; CLARIFY = ung vien bam "Hoi lai"; ANSWER = chac chan
  // la cau tra loi (het gio tu gui, "gui lai nhu cau tra loi").
  intent?: ClarificationIntent;
}

// CLARIFY: ung vien hoi lai ve cau hoi, nguoi phong van lam ro; cau hien tai giu nguyen (chua tra loi).
export type TurnAction = TurnDecision['action'] | 'CLARIFY';

export interface TurnResponse {
  action: TurnAction;
  replayed: boolean;
  status: string;
  version: number;
  conversation: ConversationSummary | null;
  // Cau hoi tiep theo (null khi FINISH): khong kem expectedKeyPoints/followUps.
  nextQuestion: InterviewQuestionEntity | null;
  // CLARIFY-1: chi co khi action = CLARIFY (nextQuestion khi do la chinh cau dang hoi).
  clarification?: ClarificationView | null;
  // CLOSE-1: chi co o luot cau ket (action FINISH): loi cuoi cua nguoi phong van (tra loi cau hoi + chao ket).
  closingReply?: { en: string; vi: string } | null;
}

export interface PlannedNext {
  decision: TurnDecision;
  nextQuestion: SelectedQuestion | null;
  nextKind: 'MAIN' | 'FOLLOW_UP' | 'CLOSING' | null;
  parentQuestionId: string | null;
  lead: Line | null;
  followUps: IInterviewQuestionFollowUp[];
  state: ConversationState;
  probeUsage: AiUsageMetadata | null;
  // Do phu cuc bo cua cau vua tra loi (null voi cau ket).
  answeredCoverage: number | null;
}
