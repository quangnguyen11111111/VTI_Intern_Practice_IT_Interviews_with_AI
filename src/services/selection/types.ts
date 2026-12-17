// Tác dụng: Kiểu `SelectedQuestion`, slot kế hoạch…
import { QuestionBankItemType } from '../../models/question-bank-item.model';
import type { InterviewQuestionPhase } from '../../models/interview-question.model';

// Nguon goc cua mot cau hoi duoc chon, dung de do luong "bam JD/CV" (P2-10).
export type QuestionSource = 'VERIFY_CLAIMED' | 'PROBE_GAP' | 'CV_GROUNDED' | 'GENERIC' | 'AI_DRAFT';

export interface SelectedExpectedKeyPoint {
  id: string;
  label: { en: string; vi: string };
  weight: number;
  required: boolean;
  aliases: string[];
  // F-01 (30/11/2026): phat bieu SAI hay gap cua y chinh (tu ngan hang).
  misconceptions?: string[];
  skillId: string | null;
}

export interface QuestionProvenance {
  source: QuestionSource;
  requirementId?: string;
  cvProjectIndex?: number;
  // MATCH-5: mã băm câu mới viết trong "CV theo JD" mà câu hỏi này kiểm chứng (edited-cv.ts claimKey).
  cvClaimKey?: string;
  // Nhan ngan hien cho ung vien (vd "Dự án: X", "Yêu cầu JD: Y").
  contextLabel?: { en: string; vi: string };
}

export type InterviewPhase = InterviewQuestionPhase;

// Hinh dang chung cho mot cau hoi da duoc chon/sinh, bat ke tu bank, CV-grounded hay AI draft.
// Day la input truc tiep de snapshot vao InterviewQuestion (P2-10).
export interface SelectedQuestion {
  bankItemId: string | null;
  order: number;
  content: { en: string; vi: string };
  difficulty: number;
  type: QuestionBankItemType;
  skillIds: string[];
  expectedKeyPoints: SelectedExpectedKeyPoint[];
  provenance: QuestionProvenance;
  // Chi co o nhanh JD+CV (InterviewPlanBuilder).
  phase?: InterviewPhase;
}

export interface SelectionWarning {
  code: string;
  message: string;
  audience: 'ADMIN' | 'USER';
}

export interface SelectionUsage {
  promptTokenCount: number;
  candidatesTokenCount: number;
  totalTokenCount: number;
}

export const ZERO_SELECTION_USAGE: SelectionUsage = Object.freeze({
  promptTokenCount: 0,
  candidatesTokenCount: 0,
  totalTokenCount: 0,
});

// Phien hoi thoai: thong tin o ke hoach di kem moi cau (cung thu tu voi questions) de chon tre
// cau kho tai tung luot (QuestionSelectionService.pickAdaptiveBankQuestion).
export interface ConversationSlotSeed {
  phase: InterviewPhase | null;
  // BANK: o lay tu kho, se duoc chon lai luc toi luot (cau trong questions la du phong).
  // PERSONALIZED: dung nguyen cau da sinh (AI/mau/cau DISCOVERY mo dau).
  fill: 'BANK' | 'PERSONALIZED';
  targetSource: QuestionSource | null;
  targetDifficulty: number;
  preferredTypes: QuestionBankItemType[];
}

export interface SelectionOptions {
  // true = chuan bi phien hoi thoai theo luot (strategy ADAPTIVE).
  conversation?: boolean;
}

export interface SelectionResult {
  questions: SelectedQuestion[];
  // Chi co khi SelectionOptions.conversation = true.
  slots?: ConversationSlotSeed[];
  // F-03: phien JD+CV co CV -> ky nang CV (skillId) de phan biet CONFIRMED / HIDDEN trong hoi thoai.
  cvSkillIds?: string[];
  requestedCount: number;
  degraded: boolean;
  fallbackTier: number;
  warnings: SelectionWarning[];
  // Chi > 0 khi tang 4 (AI_DRAFT) thuc su goi AI; InterviewOperationProcessor dung gia tri nay de
  // ghi nhan ProviderUsageAttempt/UserQuotaLedger giong duong AI cu, thay vi luon ghi 0.
  usage: SelectionUsage;
}

// B4: priority(q) = w1.weaknessMatch + w2.qualityScore + w3.requirementWeight + w4.fitGapScore
//                  - w5.recencyPenalty - w6.redundancy (+ w7.demonstratedSignal, - w8.inflationPenalty)
export interface PriorityWeights {
  weaknessMatch: number;
  qualityScore: number;
  requirementWeight: number;
  fitGapScore: number;
  recencyPenalty: number;
  redundancy: number;
  demonstratedSignal: number;
  inflationPenalty: number;
}

export const DEFAULT_PRIORITY_WEIGHTS: PriorityWeights = Object.freeze({
  weaknessMatch: 1.0,
  qualityScore: 0.6,
  requirementWeight: 0.8,
  fitGapScore: 0.8,
  recencyPenalty: 0.7,
  redundancy: 0.9,
  demonstratedSignal: 0.5,
  inflationPenalty: 0.6,
});

// B3: ngu canh phan loai nguon cau hoi, duoc du lieu tu FitAssessment + JD + CV.
export interface SelectionClassificationContext {
  jdSkillIds: Set<string>;
  cvSkillIds: Set<string>;
  // Requirement co weight lon nhat cho moi skillId (dung cho w3.requirementWeight + provenance.requirementId).
  bestRequirementBySkillId: Map<string, { id: string; weight: number }>;
  // gapScore lon nhat cho moi skillId, tu FitAssessment.learningPlan (dung cho w4.fitGapScore).
  fitGapBySkillId: Map<string, number>;
}

export function emptyClassificationContext(): SelectionClassificationContext {
  return {
    jdSkillIds: new Set(),
    cvSkillIds: new Set(),
    bestRequirementBySkillId: new Map(),
    fitGapBySkillId: new Map(),
  };
}
