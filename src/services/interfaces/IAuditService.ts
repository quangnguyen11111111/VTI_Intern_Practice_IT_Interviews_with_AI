// Tác dụng: Khai báo (interface) các hàm của service ghi nhật ký kiểm toán. Dùng làm token để inject
//   qua DI.
import { ClientSession } from 'mongoose';
import {
  AuditAction,
  AuditOutcome,
  AuditResourceType,
  AuditTargetType,
} from '../../models/audit-log.model';

export interface CreateAuditLogInput {
  actorId?: string;
  targetId?: string;
  resourceType?: AuditResourceType;
  // Truong cu (actor/target/targetType): giu de doc log audit cu cua trang system prompt (da go o PROMPT-1).
  actor?: string;
  target?: string;
  targetType?: AuditTargetType;
  action: AuditAction;
  outcome: AuditOutcome;
  requestId?: string;
  reason?: string;
  version?: number;
}

export interface IAuditService {
  hasAudit(requestId: string, action: AuditAction): Promise<boolean>;
  createAuditLog(input: CreateAuditLogInput, session?: ClientSession): Promise<void>;
}
