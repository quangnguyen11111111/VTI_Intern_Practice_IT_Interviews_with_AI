// Tác dụng: Bảng bộ trọng số chấm độ phù hợp (admin sửa được, có phiên bản). FITJ-5: thêm trọng số yêu cầu MUST yếu
//   nhất, cách xử lý blocker, m của từng mức người phán (mặc định giữ đúng cách chấm cũ).
import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IFitPolicy extends Document {
  version: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  groupWeights: { must: number; nice: number; domain: number };
  necessityDefaultWeight: { MUST: number; NICE: number; PLUS: number };
  matchStrength: { EXACT: number; HIERARCHY: number; RELATED: number };
  recencyFactor: { withinYears1: number; withinYears3: number; older: number; unknown: number };
  evidenceFactor: { EXPLICIT: number; INFERRED: number };
  seniorityFactor: { atOrAbove: number; below1: number; below2OrMore: number };
  bands: { STRONG: number; MODERATE: number; STRETCH: number };
  blockerWeightThreshold: number;
  /** Max bonus points from PLUS requirements (FitEngine); a missing PLUS never lowers the score. */
  plusBonusMax: number;
  /** FITJ-5: trộn m của yêu cầu MUST yếu nhất vào độ phủ MUST (0 = trung bình như cũ). */
  mustWeakestWeight: number;
  /** FITJ-5: DOWNGRADE_BAND (cũ) = blocker hạ band một bậc; NONE = band chỉ theo điểm. */
  blockerMode: 'DOWNGRADE_BAND' | 'NONE';
  /** FITJ-5: m của từng mức người phán (FITJ-3); KHONG_CO luôn 0. */
  judgeLevelMatch: { DU: number; MOT_PHAN: number; CHUYEN_DOI: number };
  enabledCvRules: string[];
  createdBy: Types.ObjectId | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const fitPolicySchema = new Schema<IFitPolicy>(
  {
    version: { type: Number, required: true, unique: true },
    status: { type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'], default: 'DRAFT' },
    groupWeights: {
      must: { type: Number, required: true },
      nice: { type: Number, required: true },
      domain: { type: Number, required: true },
    },
    necessityDefaultWeight: {
      MUST: { type: Number, required: true },
      NICE: { type: Number, required: true },
      PLUS: { type: Number, required: true },
    },
    matchStrength: {
      EXACT: { type: Number, required: true },
      HIERARCHY: { type: Number, required: true },
      RELATED: { type: Number, required: true },
    },
    recencyFactor: {
      withinYears1: { type: Number, required: true },
      withinYears3: { type: Number, required: true },
      older: { type: Number, required: true },
      unknown: { type: Number, required: true },
    },
    evidenceFactor: {
      EXPLICIT: { type: Number, required: true },
      INFERRED: { type: Number, required: true },
    },
    seniorityFactor: {
      atOrAbove: { type: Number, required: true },
      below1: { type: Number, required: true },
      below2OrMore: { type: Number, required: true },
    },
    bands: {
      STRONG: { type: Number, required: true },
      MODERATE: { type: Number, required: true },
      STRETCH: { type: Number, required: true },
    },
    blockerWeightThreshold: { type: Number, required: true },
    plusBonusMax: { type: Number, default: 5, min: 0, max: 20 },
    mustWeakestWeight: { type: Number, default: 0, min: 0, max: 1 },
    blockerMode: { type: String, enum: ['DOWNGRADE_BAND', 'NONE'], default: 'DOWNGRADE_BAND' },
    judgeLevelMatch: {
      DU: { type: Number, default: 1, min: 0, max: 1 },
      MOT_PHAN: { type: Number, default: 0.6, min: 0, max: 1 },
      CHUYEN_DOI: { type: Number, default: 0.45, min: 0, max: 1 },
    },
    enabledCvRules: { type: [String], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

fitPolicySchema.index({ status: 1, version: -1 });

fitPolicySchema.pre('validate', function (this: IFitPolicy) {
  const totalGroupWeight = this.groupWeights.must + this.groupWeights.nice + this.groupWeights.domain;
  if (Math.abs(totalGroupWeight - 1) > 1e-6) {
    throw new Error('FitPolicy.groupWeights phải có tổng bằng 1.0');
  }
});

const FitPolicy = mongoose.model<IFitPolicy>('FitPolicy', fitPolicySchema);

export default FitPolicy;
