// Tác dụng: Bảng hồ sơ yêu cầu công việc bóc tách từ JD (kỹ năng bắt buộc/ưu tiên, số năm, ...), cache
//   theo sourceHash.
import mongoose, { Schema, Document, Types } from 'mongoose';
import type { JdInterviewInsights } from '../services/ai/extraction-prompt';
import { IParseQuality } from './candidate-profile.model';

export interface IJobRequirement {
  id: string;
  rawLabel: string;
  skillIds: Types.ObjectId[];
  necessity: 'MUST' | 'NICE' | 'PLUS';
  minYears: number | null;
  weight: number;
  category: 'TECH' | 'EXPERIENCE' | 'EDUCATION' | 'SOFT' | 'LANGUAGE' | 'OTHER';
}

export interface IJobRequirementProfile extends Document {
  userId: Types.ObjectId;
  label: string;
  sourceHash: string;
  // Mã băm bản đã chỉnh sửa (PATCH), null khi chưa sửa. Chỉ dùng cho khoá bộ đệm Fit; sourceHash giữ
  // nguyên mã băm chữ gốc để tải lại cùng tài liệu vẫn trúng bộ đệm bóc tách (P6-14).
  editHash?: string | null;
  sourceFormat: 'PDF' | 'DOCX' | 'PASTED';
  parseQuality: IParseQuality;
  roleId: Types.ObjectId | null;
  levelId: Types.ObjectId | null;
  domain: string | null;
  employmentType: string | null;
  location: string | null;
  requirements: IJobRequirement[];
  responsibilities: string[];
  benefits: string[];
  unmappedTerms: string[];
  // Interviewer briefing extracted by AI (null in LEXICAL mode); used to ground interview questions.
  interviewInsights: JdInterviewInsights | null;
  extractorVersion: string;
  extractionMode: 'AI' | 'LEXICAL';
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: Date;
  updatedAt: Date;
}

const parseQualitySchema = new Schema<IParseQuality>(
  {
    charCount: { type: Number, required: true },
    hasTextLayer: { type: Boolean, required: true },
    interleavingScore: { type: Number, required: true },
    languageDetected: { type: String, enum: ['VI', 'EN', 'MIXED'], required: true },
    confidence: { type: Number, required: true },
    warnings: { type: [String], default: [] },
  },
  { _id: false }
);

const jobRequirementProfileSchema = new Schema<IJobRequirementProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    label: { type: String, required: true, trim: true, maxlength: 120 },
    sourceHash: { type: String, required: true },
    editHash: { type: String, default: null },
    sourceFormat: { type: String, enum: ['PDF', 'DOCX', 'PASTED'], required: true },
    parseQuality: { type: parseQualitySchema, required: true },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', default: null },
    levelId: { type: Schema.Types.ObjectId, ref: 'Level', default: null },
    domain: { type: String, trim: true, maxlength: 80, default: null },
    employmentType: { type: String, trim: true, maxlength: 80, default: null },
    location: { type: String, trim: true, maxlength: 120, default: null },
    requirements: [
      {
        _id: false,
        id: { type: String, required: true },
        rawLabel: { type: String, required: true, maxlength: 500 },
        skillIds: [{ type: Schema.Types.ObjectId, ref: 'SkillNode' }],
        necessity: { type: String, enum: ['MUST', 'NICE', 'PLUS'], required: true },
        minYears: { type: Number, default: null },
        weight: { type: Number, required: true, min: 0, max: 1 },
        category: {
          type: String,
          enum: ['TECH', 'EXPERIENCE', 'EDUCATION', 'SOFT', 'LANGUAGE', 'OTHER'],
          required: true,
        },
      },
    ],
    responsibilities: { type: [String], default: [] },
    benefits: { type: [String], default: [] },
    unmappedTerms: { type: [String], default: [] },
    interviewInsights: { type: Schema.Types.Mixed, default: null },
    extractorVersion: { type: String, required: true },
    extractionMode: { type: String, enum: ['AI', 'LEXICAL'], required: true },
    status: { type: String, enum: ['ACTIVE', 'ARCHIVED'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

jobRequirementProfileSchema.index({ userId: 1, sourceHash: 1 }, { unique: true });
jobRequirementProfileSchema.index({ userId: 1, status: 1, updatedAt: -1 });

const JobRequirementProfile = mongoose.model<IJobRequirementProfile>(
  'JobRequirementProfile',
  jobRequirementProfileSchema
);

export default JobRequirementProfile;
