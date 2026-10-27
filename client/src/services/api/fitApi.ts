import { request } from '../../auth/apiClient';
import type { FitAssessment } from '../../types/intake';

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
};
