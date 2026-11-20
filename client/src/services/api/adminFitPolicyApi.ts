// Tác dụng: Các hàm gọi API backend cho bộ trọng số Fit (admin).
import { request } from '../../auth/apiClient';
import type { FitPolicy } from '../../types/intake';

export type UpdateFitPolicyPayload = Partial<
  Pick<
    FitPolicy,
    | 'groupWeights'
    | 'necessityDefaultWeight'
    | 'matchStrength'
    | 'recencyFactor'
    | 'evidenceFactor'
    | 'seniorityFactor'
    | 'bands'
    | 'blockerWeightThreshold'
    | 'enabledCvRules'
  >
>;

export const adminFitPolicyApi = {
  list: () => request<FitPolicy[]>('admin/fit-policy'),

  getById: (id: string) => request<FitPolicy>(`admin/fit-policy/${id}`),

  createDraft: () => request<FitPolicy>('admin/fit-policy', { method: 'POST', body: JSON.stringify({}) }),

  update: (id: string, patch: UpdateFitPolicyPayload) =>
    request<FitPolicy>(`admin/fit-policy/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  publish: (id: string) => request<FitPolicy>(`admin/fit-policy/${id}/publish`, { method: 'POST', body: JSON.stringify({}) }),
};
