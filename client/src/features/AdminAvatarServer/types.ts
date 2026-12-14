// Tác dụng: Kiểu dữ liệu trang admin bật/tắt máy GPU người phỏng vấn ảo (AVATAR-1), khớp JSON của
//   GET /admin/avatar-server (backend services/avatar/vm/AvatarVmService.ts).

// MISSING = chưa có máy; OFF = đã tắt; STARTING = Google đang bật; BOOTING = máy chạy, Ditto chưa sẵn sàng;
// READY = dùng được; STOPPING = đang tắt
export type AvatarVmPhase = 'MISSING' | 'OFF' | 'STARTING' | 'BOOTING' | 'READY' | 'STOPPING';

export type AvatarVmErrorKind = 'STOCKOUT' | 'PERMISSION' | 'NOT_FOUND' | 'OTHER';

export interface AvatarVmJob {
  kind: 'START' | 'STOP';
  startedAt: string;
  finishedAt?: string;
  error?: AvatarVmErrorKind;
}

export interface AvatarVmStatus {
  enabled: boolean;
  phase: AvatarVmPhase;
  vm: { zone: string; status: string; startedAt?: string; provisioning?: string } | null;
  autoStopAt?: string;
  rendererConfigured: boolean;
  rendererReady: boolean;
  sessions: number;
  job: AvatarVmJob | null;
}
