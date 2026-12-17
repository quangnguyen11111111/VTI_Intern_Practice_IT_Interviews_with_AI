// Tác dụng: Các hàm gọi API backend cho đánh giá độ phù hợp và CV theo JD.
import { request } from '../../auth/apiClient';
import type {
  AssessmentComparison,
  ConfirmationAnswer,
  FitAssessment,
  IRewriteSuggestion,
  RewriteActionType,
  TailoredCvDraft,
  TailoredCvListItem,
  TailoredCvView,
  RewriteAllItem,
  RewriteAllSummary,
} from '../../types/intake';

export const fitApi = {
  create: (candidateProfileId: string, jobProfileId: string) =>
    request<FitAssessment>('fit-assessments', {
      method: 'POST',
      body: JSON.stringify({ candidateProfileId, jobProfileId }),
    }),

  getById: (id: string) => request<FitAssessment>(`fit-assessments/${id}`),

  acknowledge: (id: string) =>
    request<FitAssessment>(`fit-assessments/${id}/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  confirmRequirement: (id: string, requirementId: string, answer: ConfirmationAnswer) =>
    request<FitAssessment>(`fit-assessments/${id}/confirmations`, {
      method: 'POST',
      body: JSON.stringify({ requirementId, answer }),
    }),

  /** MATCH-2 bước 4: một lần gọi AI cho mọi dòng còn sửa được (tính một lượt hạn mức intake). */
  suggestRewriteAll: (id: string, items: RewriteAllItem[]) =>
    request<{ view: TailoredCvView; summary: RewriteAllSummary }>(`fit-assessments/${id}/rewrite-suggestions/all`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  suggestRewrite: (id: string, requirementId: string, options: { actionType?: RewriteActionType; sourceText?: string } = {}) =>
    request<IRewriteSuggestion>(`fit-assessments/${id}/rewrite-suggestions`, {
      method: 'POST',
      body: JSON.stringify({
        requirementId,
        ...(options.actionType ? { actionType: options.actionType } : {}),
        ...(options.sourceText?.trim() ? { sourceText: options.sourceText.trim() } : {}),
      }),
    }),

  compare: (id: string) => request<AssessmentComparison | null>(`fit-assessments/${id}/compare`),

  getTailoredCv: (id: string) => request<TailoredCvView>(`fit-assessments/${id}/tailored-cv`),

  saveTailoredCv: (id: string, draft: TailoredCvDraft) =>
    request<TailoredCvView>(`fit-assessments/${id}/tailored-cv`, {
      method: 'PUT',
      body: JSON.stringify(draft),
    }),

  listTailoredCvs: () => request<TailoredCvListItem[]>('fit-assessments/tailored-cvs'),
};
