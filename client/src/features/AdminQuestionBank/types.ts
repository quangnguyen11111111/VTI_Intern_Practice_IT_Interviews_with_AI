// Tác dụng: Kiểu dữ liệu câu hỏi trong ngân hàng câu hỏi (loại, trạng thái, độ khó).
export type QuestionBankItemType =
  | 'THEORY'
  | 'PRACTICAL'
  | 'PROJECT'
  | 'SCENARIO'
  | 'SYSTEM_DESIGN'
  | 'DEBUG'
  | 'MCQ'
  | 'DISCOVERY';

export type QuestionBankItemStatus = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'RETIRED';

export const QUESTION_BANK_TYPES: QuestionBankItemType[] = [
  'THEORY',
  'PRACTICAL',
  'PROJECT',
  'SCENARIO',
  'SYSTEM_DESIGN',
  'DEBUG',
  'MCQ',
  'DISCOVERY',
];

export const QUESTION_BANK_STATUSES: QuestionBankItemStatus[] = ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'RETIRED'];

export interface LocalizedText {
  en: string;
  vi: string;
}

export interface ExpectedKeyPoint {
  id?: string;
  label: LocalizedText;
  weight: number;
  required: boolean;
  aliases: string[];
  // F-01 (30/11/2026): phat bieu SAI hay gap (chua co o form, giu nguyen khi sua).
  misconceptions?: string[];
  skillId?: string | null;
}

export interface FollowUp {
  whenCoverageBelow: number;
  questionRef?: string | null;
  text: LocalizedText;
  // F-06 (30/11/2026): GAP = hỏi lại ý chính còn thiếu, DEEPEN = đào sâu khi trả lời tốt (chưa có ở form, giữ nguyên khi sửa).
  purpose?: 'GAP' | 'DEEPEN';
  targetKeyPointId?: string | null;
}

export interface McqOption {
  label: LocalizedText;
  isCorrect: boolean;
}

export interface QuestionBankStats {
  timesAsked: number;
  avgScore: number;
  pValue: number | null;
  discriminationIndex: number | null;
}

export interface QuestionBankItem {
  _id: string;
  code: string;
  content: LocalizedText;
  roleIds: string[];
  levelIds: string[];
  technologyIds: string[];
  skillIds: string[];
  difficulty: number;
  type: QuestionBankItemType;
  estimatedSeconds: number;
  expectedKeyPoints: ExpectedKeyPoint[];
  followUps: FollowUp[];
  mcqOptions: McqOption[];
  modelAnswer: LocalizedText;
  stats: QuestionBankStats;
  source: 'CURATED' | 'AI_DRAFT';
  status: QuestionBankItemStatus;
  createdBy: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionBankPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface GetQuestionBankParams {
  page?: number;
  limit?: number;
  status?: QuestionBankItemStatus;
  type?: QuestionBankItemType;
  roleId?: string;
  levelId?: string;
  technologyId?: string;
  skillId?: string;
  search?: string;
}

export interface QuestionBankFormValues {
  content: LocalizedText;
  roleIds: string[];
  levelIds: string[];
  technologyIds: string[];
  skillIds: string[];
  difficulty: number;
  type: QuestionBankItemType;
  estimatedSeconds: number;
  expectedKeyPoints: ExpectedKeyPoint[];
  followUps: FollowUp[];
  mcqOptions: McqOption[];
  modelAnswer: LocalizedText;
}

export interface AiDraftRequest {
  roleCode: string;
  levelCode: string;
  skillCodes: string[];
  count: number;
}

export type ReviewCriterionKey = 'SCOPE' | 'SKILL_ALIGNMENT' | 'CLARITY' | 'KEY_POINTS_WEIGHT' | 'DUPLICATE';
export type ReviewSeverity = 'BLOCKER' | 'WARNING' | 'INFO';
export type ReviewRecommendation = 'APPROVE_SUGGESTED' | 'NEEDS_CHANGES' | 'REJECT_SUGGESTED';

export interface ReviewFinding {
  criterion: ReviewCriterionKey;
  label: string;
  passed: boolean;
  severity: ReviewSeverity;
  message: string;
}

export interface QuestionReviewReport {
  questionId: string;
  generatedAt: string;
  aiAssisted: boolean;
  findings: ReviewFinding[];
  recommendation: ReviewRecommendation;
  disclaimer: string;
}

export const emptyFormValues = (): QuestionBankFormValues => ({
  content: { en: '', vi: '' },
  roleIds: [],
  levelIds: [],
  technologyIds: [],
  skillIds: [],
  difficulty: 3,
  type: 'THEORY',
  estimatedSeconds: 180,
  expectedKeyPoints: [],
  followUps: [],
  mcqOptions: [],
  modelAnswer: { en: '', vi: '' },
});

export const toFormValues = (item: QuestionBankItem): QuestionBankFormValues => ({
  content: item.content,
  roleIds: item.roleIds,
  levelIds: item.levelIds,
  technologyIds: item.technologyIds,
  skillIds: item.skillIds,
  difficulty: item.difficulty,
  type: item.type,
  estimatedSeconds: item.estimatedSeconds,
  expectedKeyPoints: item.expectedKeyPoints,
  followUps: item.followUps,
  mcqOptions: item.mcqOptions,
  modelAnswer: item.modelAnswer,
});
