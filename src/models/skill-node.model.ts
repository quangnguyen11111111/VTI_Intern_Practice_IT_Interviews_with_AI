// Tác dụng: Bảng cây kỹ năng (taxonomy): tên chuẩn, bí danh, quan hệ cha-con, trạng thái duyệt.
import mongoose, { Schema, Document, Types } from 'mongoose';

export type SkillNodeKind =
  | 'LANGUAGE'
  | 'FRAMEWORK'
  | 'LIBRARY'
  | 'TOOL'
  | 'PLATFORM'
  | 'CONCEPT'
  | 'DATABASE'
  | 'METHODOLOGY'
  | 'SOFT_SKILL'
  | 'DOMAIN';

export type SkillNodeStatus = 'ACTIVE' | 'PENDING_REVIEW' | 'INACTIVE';

export interface ISkillNode extends Document {
  code: string;
  name: { en: string; vi: string };
  kind: SkillNodeKind;
  aliases: string[];
  parentId: Types.ObjectId | null;
  relatedIds: Types.ObjectId[];
  technologyId: Types.ObjectId | null;
  roleIds: Types.ObjectId[];
  marketWeight: number;
  status: SkillNodeStatus;
  proposedCount: number;
  createdBy: Types.ObjectId | null;
  reviewedBy: Types.ObjectId | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const skillNodeSchema = new Schema<ISkillNode>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      en: { type: String, required: true, trim: true, maxlength: 120 },
      vi: { type: String, required: true, trim: true, maxlength: 120 },
    },
    kind: {
      type: String,
      enum: [
        'LANGUAGE',
        'FRAMEWORK',
        'LIBRARY',
        'TOOL',
        'PLATFORM',
        'CONCEPT',
        'DATABASE',
        'METHODOLOGY',
        'SOFT_SKILL',
        'DOMAIN',
      ],
      required: true,
    },
    aliases: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 80 }],
      default: [],
    },
    parentId: { type: Schema.Types.ObjectId, ref: 'SkillNode', default: null },
    relatedIds: [{ type: Schema.Types.ObjectId, ref: 'SkillNode' }],
    technologyId: { type: Schema.Types.ObjectId, ref: 'Technology', default: null },
    roleIds: [{ type: Schema.Types.ObjectId, ref: 'Role' }],
    marketWeight: { type: Number, min: 0, max: 1, default: 0.5 },
    status: {
      type: String,
      enum: ['ACTIVE', 'PENDING_REVIEW', 'INACTIVE'],
      default: 'ACTIVE',
    },
    proposedCount: { type: Number, default: 0, min: 0 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// code is implicitly indexed by unique: true
skillNodeSchema.index({ aliases: 1 });
skillNodeSchema.index({ status: 1, kind: 1 });
skillNodeSchema.index({ roleIds: 1, status: 1 });
skillNodeSchema.index({ status: 1, proposedCount: -1 });

const SkillNode = mongoose.model<ISkillNode>('SkillNode', skillNodeSchema);

export default SkillNode;
