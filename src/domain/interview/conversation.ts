// Tác dụng: Kiểu `ConversationState` lưu trên `InterviewSession.conversation` cho phiên hội thoại
//   ADAPTIVE (phiên cũ = null), kèm bản nháp câu hỏi chuẩn bị sẵn cho từng ô.
// Trang thai phien phong van hoi thoai theo luot (strategy ADAPTIVE).
// Luu tren InterviewSession.conversation; phien cu (bai thi 5 cau) co conversation = null.

export type ConversationStage = 'MAIN' | 'CLOSING' | 'DONE';

export type ConversationSlotFill = 'BANK' | 'PERSONALIZED';

// Ban nhap cau hoi da chuan bi san cho mot o (hinh dang = SelectedQuestion cua selection/types.ts).
// Luu dang JSON thuan de khong phu thuoc vong giua model va service.
export type ConversationDraft = Record<string, unknown>;

export interface ConversationSlotState {
  index: number;
  phase: string | null;
  fill: ConversationSlotFill;
  targetSource: string | null;
  // Do kho ke hoach ban dau; do kho thuc te = targetDifficulty + difficultyShift (lam tron 1-5).
  targetDifficulty: number;
  preferredTypes: string[];
  // Cau ca nhan hoa sinh san (AI/mau) hoac cau kho chon thu luc generate (du phong khi chon tre that bai).
  draft: ConversationDraft | null;
  // Id cau hoi da tao cho o nay (khi da hoi).
  questionId: string | null;
}

// F-03: CONFIRMED = tra loi dat + co nhac ky nang; INFLATED = cau hoi ve ky nang ma tra loi yeu/bo qua;
// HIDDEN = tra loi dat, nhac ky nang ma CV khong ghi. Quy tac: services/discovery/skill-evidence.ts.
export interface ConversationSkillSignal {
  skillId: string;
  disposition: 'CONFIRMED' | 'INFLATED' | 'HIDDEN';
  signal: number;
  // true/false = ky nang co/khong co trong CV; null = phien khong co CV (hoac phien truoc F-03).
  onCv?: boolean | null;
}

export interface ConversationState {
  stage: ConversationStage;
  plan: ConversationSlotState[];
  currentQuestionId: string | null;
  mainAsked: number;
  followUpsUsed: number;
  aiProbesUsed: number;
  replanCount: number;
  // Tong muc tang/giam do kho da ap dung cho cac o con lai (AdaptivePlanner.replan).
  difficultyShift: number;
  // Do phu cuc bo (0-1) cua cac cau chinh da tra loi, theo thu tu.
  coverageHistory: number[];
  skillSignals: ConversationSkillSignal[];
  // F-03: ky nang trong CV chup luc tao phien (phien JD+CV); null/undefined = khong co CV -> khong co HIDDEN.
  cvSkillIds?: string[] | null;
  // Cau kho da hoi trong phien (khong hoi lai).
  usedBankItemIds: string[];
  // CLARIFY-1: so lan ung vien hoi lai / xin lam ro trong ca phien (phien cu: undefined = 0).
  clarificationsUsed?: number;
}

// Ban rut gon tra ve cho client (khong lo plan/draft/expectedKeyPoints).
export interface ConversationSummary {
  stage: ConversationStage;
  currentQuestionId: string | null;
  mainAsked: number;
  mainTotal: number;
  followUpsUsed: number;
  followUpsMax: number;
  // CLARIFY-1: luot hoi lai da dung / toi da trong phien; toi da moi cau de client an nut "Hoi lai" khi het.
  clarificationsUsed: number;
  clarificationsMax: number;
  clarificationsPerQuestion: number;
}
