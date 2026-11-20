// Tác dụng: Các hàm gọi API backend cho ngân hàng câu hỏi (admin).
import { request } from '../../auth/apiClient';
import type {
  AiDraftRequest,
  GetQuestionBankParams,
  QuestionBankFormValues,
  QuestionBankItem,
  QuestionBankPagination,
  QuestionReviewReport,
} from '../../features/AdminQuestionBank/types';

const buildQuery = (params: GetQuestionBankParams): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.status) searchParams.set('status', params.status);
  if (params.type) searchParams.set('type', params.type);
  if (params.roleId) searchParams.set('roleId', params.roleId);
  if (params.levelId) searchParams.set('levelId', params.levelId);
  if (params.technologyId) searchParams.set('technologyId', params.technologyId);
  if (params.skillId) searchParams.set('skillId', params.skillId);
  if (params.search) searchParams.set('search', params.search);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

export const adminQuestionBankApi = {
  list: (params: GetQuestionBankParams = {}) =>
    request<{ items: QuestionBankItem[]; pagination: QuestionBankPagination }>(
      `admin/question-bank${buildQuery(params)}`
    ),

  getById: (id: string) => request<QuestionBankItem>(`admin/question-bank/${id}`),

  create: (payload: QuestionBankFormValues) =>
    request<QuestionBankItem>('admin/question-bank', { method: 'POST', body: JSON.stringify(payload) }),

  update: (id: string, payload: Partial<QuestionBankFormValues>) =>
    request<QuestionBankItem>(`admin/question-bank/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  aiDraft: (payload: AiDraftRequest) =>
    request<QuestionBankItem[]>('admin/question-bank/ai-draft', { method: 'POST', body: JSON.stringify(payload) }),

  review: (id: string) =>
    request<QuestionReviewReport>(`admin/question-bank/${id}/review`, { method: 'POST', body: JSON.stringify({}) }),

  publish: (id: string) =>
    request<QuestionBankItem>(`admin/question-bank/${id}/publish`, { method: 'POST', body: JSON.stringify({}) }),

  retire: (id: string) =>
    request<QuestionBankItem>(`admin/question-bank/${id}/retire`, { method: 'POST', body: JSON.stringify({}) }),
};
