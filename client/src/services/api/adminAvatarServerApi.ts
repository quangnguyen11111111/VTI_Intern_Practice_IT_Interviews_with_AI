// Tác dụng: Các hàm gọi API backend bật/tắt máy GPU người phỏng vấn ảo (admin, AVATAR-1): xem trạng thái, Bật, Tắt.
import type { AvatarVmJob, AvatarVmStatus } from '../../features/AdminAvatarServer/types';
import { request } from '../../auth/apiClient';

export const adminAvatarServerApi = {
  getStatus: () => request<AvatarVmStatus>('admin/avatar-server'),
  // 202: Google bật/tắt máy chạy nền, hỏi lại getStatus để biết tiến độ
  start: () => request<{ job: AvatarVmJob }>('admin/avatar-server/start', { method: 'POST', body: JSON.stringify({}) }),
  stop: () => request<{ job: AvatarVmJob }>('admin/avatar-server/stop', { method: 'POST', body: JSON.stringify({}) }),
};
