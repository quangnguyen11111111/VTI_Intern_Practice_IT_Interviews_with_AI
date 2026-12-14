// Tác dụng: Khai báo (interface) lớp mỏng gọi Google Compute Engine cho máy GPU người phỏng vấn ảo: xem trạng thái,
//   bật (start), tắt (stop) ĐÚNG MỘT VM cố định (AVATAR_VM_NAME). AvatarVmService chỉ dùng interface này nên test
//   được bằng bản giả.

// Trạng thái VM đúng như Compute Engine trả (PROVISIONING, STAGING, RUNNING, STOPPING, TERMINATED, SUSPENDED...)
export interface AvatarVmInstance {
  zone: string;
  status: string;
  startedAt?: string;      // lastStartTimestamp (ISO)
  maxRunSeconds?: number;  // scheduling.maxRunDuration: Google tự dừng VM sau startedAt + maxRunSeconds
  provisioning?: string;   // SPOT | STANDARD
}

// Lỗi gateway đã phân loại: STOCKOUT = zone của VM đang hết GPU L4 (thử lại sau); PERMISSION = service account thiếu
// quyền; NOT_FOUND = không có VM; OTHER = còn lại.
export type AvatarVmGatewayErrorKind = 'STOCKOUT' | 'PERMISSION' | 'NOT_FOUND' | 'OTHER';

export class AvatarVmGatewayError extends Error {
  constructor(public readonly kind: AvatarVmGatewayErrorKind, message: string) {
    super(message);
    this.name = 'AvatarVmGatewayError';
  }
}

export interface IAvatarVmGateway {
  /** VM tên AVATAR_VM_NAME ở zone này, null nếu không có. */
  getInstance(zone: string): Promise<AvatarVmInstance | null>;
  /** Bật VM đang dừng và CHỜ Google xác nhận (zone hết GPU thì ném STOCKOUT). */
  startInstance(zone: string): Promise<void>;
  /** Dừng VM (giữ đĩa, IP tĩnh) và chờ xong. */
  stopInstance(zone: string): Promise<void>;
}
