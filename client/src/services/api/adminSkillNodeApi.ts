// Tác dụng: Các hàm gọi API backend cho cây kỹ năng (admin).
import { request } from '../../auth/apiClient';
import type {
  SkillNode,
  SkillNodePagination,
  GetSkillNodesParams,
  UpdateSkillNodeDto,
} from '../../features/AdminSkillTaxonomy/types';

const buildQuery = (params: GetSkillNodesParams): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.status) searchParams.set('status', params.status);
  if (params.kind) searchParams.set('kind', params.kind);
  if (params.search) searchParams.set('search', params.search);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

export const adminSkillNodeApi = {
  getSkillNodes: async (
    params: GetSkillNodesParams = {}
  ): Promise<{ skillNodes: SkillNode[]; pagination: SkillNodePagination }> => {
    return request(`admin/skill-nodes${buildQuery(params)}`);
  },

  updateSkillNode: async (id: string, payload: UpdateSkillNodeDto): Promise<SkillNode> => {
    return request<SkillNode>(`admin/skill-nodes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  approveSkillNode: async (id: string): Promise<SkillNode> => {
    return request<SkillNode>(`admin/skill-nodes/${id}/approve`, {
      method: 'POST',
    });
  },
};
