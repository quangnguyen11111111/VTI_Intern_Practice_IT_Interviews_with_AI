import { request } from '../../auth/apiClient';
import type {
  AssessmentComparison,
  ConfirmationAnswer,
  FitAssessment,
  IRewriteSuggestion,
  RewriteActionType,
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
};
