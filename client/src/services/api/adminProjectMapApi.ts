// Tác dụng: Các hàm gọi API backend cho sơ đồ luồng chức năng (admin).
import { request } from '../../auth/apiClient';
import type { ProjectMap } from '../../features/AdminProjectMap/types';

export const adminProjectMapApi = {
  getProjectMap: async (): Promise<ProjectMap> => request<ProjectMap>('admin/project-map')
};
