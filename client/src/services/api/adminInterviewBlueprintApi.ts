// Tác dụng: Các hàm gọi API backend cho blueprint phỏng vấn (admin).
import { request } from '../../auth/apiClient';
import type {
  BlueprintFormValues,
  BlueprintPagination,
  GetBlueprintParams,
  InterviewBlueprint,
} from '../../features/AdminInterviewBlueprint/types';

const buildQuery = (params: GetBlueprintParams): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.status) searchParams.set('status', params.status);
  if (params.roleId) searchParams.set('roleId', params.roleId);
  if (params.levelId) searchParams.set('levelId', params.levelId);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

export const adminInterviewBlueprintApi = {
  list: (params: GetBlueprintParams = {}) =>
    request<{ blueprints: InterviewBlueprint[]; pagination: BlueprintPagination }>(
      `admin/blueprints${buildQuery(params)}`
    ),

  getById: (id: string) => request<InterviewBlueprint>(`admin/blueprints/${id}`),

  create: (payload: BlueprintFormValues) =>
    request<InterviewBlueprint>('admin/blueprints', { method: 'POST', body: JSON.stringify(payload) }),

  update: (id: string, payload: Partial<BlueprintFormValues>) =>
    request<InterviewBlueprint>(`admin/blueprints/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  publish: (id: string) =>
    request<InterviewBlueprint>(`admin/blueprints/${id}/publish`, { method: 'POST', body: JSON.stringify({}) }),

  archive: (id: string) =>
    request<InterviewBlueprint>(`admin/blueprints/${id}/archive`, { method: 'POST', body: JSON.stringify({}) }),
};
