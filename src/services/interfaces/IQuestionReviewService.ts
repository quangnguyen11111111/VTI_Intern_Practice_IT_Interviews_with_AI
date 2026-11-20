// Tác dụng: Khai báo (interface) các hàm của service nhờ AI rà soát chất lượng câu hỏi. Dùng làm token
//   để inject qua DI.
export type ReviewCriterionKey = 'SCOPE' | 'SKILL_ALIGNMENT' | 'CLARITY' | 'KEY_POINTS_WEIGHT' | 'DUPLICATE';
export type ReviewSeverity = 'BLOCKER' | 'WARNING' | 'INFO';
export type ReviewRecommendation = 'APPROVE_SUGGESTED' | 'NEEDS_CHANGES' | 'REJECT_SUGGESTED';

export interface IReviewFinding {
  criterion: ReviewCriterionKey;
  label: string;
  passed: boolean;
  severity: ReviewSeverity;
  message: string;
}

export interface IQuestionReviewReport {
  questionId: string;
  generatedAt: Date;
  aiAssisted: boolean;
  findings: IReviewFinding[];
  recommendation: ReviewRecommendation;
  disclaimer: string;
}

export interface IQuestionReviewService {
  reviewDraft(questionId: string): Promise<IQuestionReviewReport>;
}
