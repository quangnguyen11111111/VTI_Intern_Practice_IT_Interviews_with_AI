import { QuestionBankItemType } from '../../models/QuestionBankItem';

// Nguon goc cua mot cau hoi duoc chon, dung de do luong "bam JD/CV" (P2-10).
export type QuestionSource = 'VERIFY_CLAIMED' | 'PROBE_GAP' | 'CV_GROUNDED' | 'GENERIC' | 'AI_DRAFT';

export interface SelectedExpectedKeyPoint {
  id: string;
  label: { en: string; vi: string };
  weight: number;
  required: boolean;
  aliases: string[];
  skillId: string | null;
}

export interface QuestionProvenance {
  source: QuestionSource;
  requirementId?: string;
  cvProjectIndex?: number;
}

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

export interface SelectionResult {
  questions: SelectedQuestion[];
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
