// Tác dụng: Bảng nhật ký kiểm toán: ai làm hành động gì, lên tài nguyên nào, kết quả ra sao.
import mongoose, { Document, Schema } from 'mongoose';

export type AuditOutcome = 'SUCCESS' | 'FAILURE';

export type AuditAction =
  | 'LOCK_USER'
  | 'UNLOCK_USER'
  | 'CREATE_ROLE'
  | 'UPDATE_ROLE'
  | 'DELETE_ROLE'
  | 'CREATE_LEVEL'
  | 'UPDATE_LEVEL'
  | 'DELETE_LEVEL'
  | 'CREATE_TECHNOLOGY'
  | 'UPDATE_TECHNOLOGY'
  | 'DELETE_TECHNOLOGY'
  | 'CREATE_PROMPT_DRAFT'
  | 'PUBLISH_PROMPT'
  | 'ROLLBACK_PROMPT'
  | 'UPDATE_SKILL_NODE'
  | 'APPROVE_SKILL_NODE'
  | 'CREATE_QUESTION_DRAFT'
  | 'UPDATE_QUESTION_BANK_ITEM'
  | 'PUBLISH_QUESTION_BANK_ITEM'
  | 'RETIRE_QUESTION_BANK_ITEM'
  | 'CREATE_BLUEPRINT'
  | 'UPDATE_BLUEPRINT'
  | 'PUBLISH_BLUEPRINT'
  | 'ARCHIVE_BLUEPRINT'
  // AVATAR-1: admin bật/tắt máy GPU người phỏng vấn ảo
  | 'START_AVATAR_VM'
  | 'STOP_AVATAR_VM';

export type AuditResourceType = 'USER' | 'ROLE' | 'LEVEL' | 'TECHNOLOGY' | 'SKILL_NODE' | 'QUESTION_BANK_ITEM' | 'INTERVIEW_BLUEPRINT' | 'AVATAR_VM';
// PROMPT-1: trang system prompt da go; giu 'SYSTEM_PROMPT' va cac action *_PROMPT de log audit cu van doc / validate duoc.
export type AuditTargetType = 'USER' | 'SYSTEM_PROMPT';

export interface IAuditLog extends Document {
  actor: mongoose.Types.ObjectId;
  target?: mongoose.Types.ObjectId;
  targetType: AuditTargetType;
  resourceType?: AuditResourceType;
  action: AuditAction;
  outcome: AuditOutcome;
  requestId: string;
  reason?: string;
  version?: number;
  timestamp: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actor: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    target: {
      type: Schema.Types.ObjectId,
      required: false,
      immutable: true,
    },
    targetType: {
      type: String,
      enum: ['USER', 'SYSTEM_PROMPT'],
      default: 'USER',
      required: true,
      immutable: true,
    },
    resourceType: {
      type: String,
      enum: ['USER', 'ROLE', 'LEVEL', 'TECHNOLOGY', 'SKILL_NODE', 'QUESTION_BANK_ITEM', 'INTERVIEW_BLUEPRINT', 'AVATAR_VM'],
      required: false,
      immutable: true,
    },
    action: {
      type: String,
      enum: [
        'LOCK_USER',
        'UNLOCK_USER',
        'CREATE_ROLE',
        'UPDATE_ROLE',
        'DELETE_ROLE',
        'CREATE_LEVEL',
        'UPDATE_LEVEL',
        'DELETE_LEVEL',
        'CREATE_TECHNOLOGY',
        'UPDATE_TECHNOLOGY',
        'DELETE_TECHNOLOGY',
        'CREATE_PROMPT_DRAFT',
        'PUBLISH_PROMPT',
        'ROLLBACK_PROMPT',
        'UPDATE_SKILL_NODE',
        'APPROVE_SKILL_NODE',
        'CREATE_QUESTION_DRAFT',
        'UPDATE_QUESTION_BANK_ITEM',
        'PUBLISH_QUESTION_BANK_ITEM',
        'RETIRE_QUESTION_BANK_ITEM',
        'CREATE_BLUEPRINT',
        'UPDATE_BLUEPRINT',
        'PUBLISH_BLUEPRINT',
        'ARCHIVE_BLUEPRINT',
        'START_AVATAR_VM',
        'STOP_AVATAR_VM',
      ],
      required: true,
      immutable: true,
    },
    outcome: {
      type: String,
      enum: ['SUCCESS', 'FAILURE'],
      required: true,
      immutable: true,
    },
    requestId: {
      type: String,
      required: true,
      immutable: true,
      match: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    },
    reason: {
      type: String,
      required: false,
      immutable: true,
      maxlength: 64,
      match: /^[A-Z][A-Z0-9_]{2,63}$/,
    },
    version: {
      type: Number,
      min: 1,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
      immutable: true,
    },
  },
  { timestamps: false },
);

auditLogSchema.index({ actor: 1 });
auditLogSchema.index({ target: 1 });
auditLogSchema.index({ targetType: 1, target: 1 });
auditLogSchema.index({ resourceType: 1, target: 1, timestamp: -1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ requestId: 1, action: 1 }, { unique: true });

const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);

export default AuditLog;
