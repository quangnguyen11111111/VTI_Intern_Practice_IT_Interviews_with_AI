// Tác dụng: Các hàm gọi API backend cho danh mục vị trí / cấp độ / công nghệ.
import { request } from '../../auth/apiClient';
import type {
  GetTaxonomyParams,
  TaxonomyFormValues,
  TaxonomyItem,
  TaxonomyPagination,
  TaxonomyResource,
} from '../../features/AdminRoleLevelTech/types';

const buildQuery = (params: GetTaxonomyParams): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.status) searchParams.set('status', params.status);
  if (params.code) searchParams.set('code', params.code);
  if (params.roleId) searchParams.set('roleId', params.roleId);
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

export const adminRoleLevelTechApi = {
  list: async (
    resource: TaxonomyResource,
    params: GetTaxonomyParams = {}
  ): Promise<{ items: TaxonomyItem[]; pagination: TaxonomyPagination }> => {
    const data = await request<Record<string, unknown>>(`${resource}${buildQuery(params)}`);
    return {
      items: (data[resource] ?? []) as TaxonomyItem[],
      pagination: data.pagination as TaxonomyPagination,
    };
  },

  create: async (resource: TaxonomyResource, payload: TaxonomyFormValues): Promise<TaxonomyItem> => {
    return request<TaxonomyItem>(resource, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update: async (resource: TaxonomyResource, id: string, payload: Partial<TaxonomyFormValues>): Promise<TaxonomyItem> => {
    return request<TaxonomyItem>(`${resource}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  remove: async (resource: TaxonomyResource, id: string): Promise<void> => {
    await request<void>(`${resource}/${id}`, { method: 'DELETE' });
  },
};
