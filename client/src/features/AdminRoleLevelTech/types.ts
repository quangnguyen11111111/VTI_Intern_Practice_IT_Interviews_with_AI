// Tác dụng: Kiểu dữ liệu danh mục vị trí / cấp độ / công nghệ.
export type TaxonomyResource = 'roles' | 'levels' | 'technologies';
export type TaxonomyStatus = 'ACTIVE' | 'INACTIVE';

export interface RoleRef {
  _id: string;
  code: string;
  name: string;
}

export interface TaxonomyItem {
  _id: string;
  code: string;
  name: string;
  description?: string;
  status: TaxonomyStatus;
  icon?: string;
  roles?: RoleRef[];
  createdAt: string;
  updatedAt: string;
}

export interface GetTaxonomyParams {
  page?: number;
  limit?: number;
  status?: TaxonomyStatus;
  code?: string;
  roleId?: string;
}

export interface TaxonomyPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface TaxonomyFormValues {
  code: string;
  name: string;
  description?: string;
  status?: TaxonomyStatus;
  icon?: string;
  roles?: string[];
}

export const TAXONOMY_RESOURCE_LABEL: Record<TaxonomyResource, { singular: string; plural: string }> = {
  roles: { singular: 'Role', plural: 'Danh mục Role' },
  levels: { singular: 'Level', plural: 'Danh mục Level' },
  technologies: { singular: 'Technology', plural: 'Danh mục Technology' },
};
