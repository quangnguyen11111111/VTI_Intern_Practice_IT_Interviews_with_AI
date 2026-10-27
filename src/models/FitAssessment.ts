import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IFitBreakdownItem {
  requirementId: string;
  status: 'MET' | 'PARTIAL' | 'WEAK_EVIDENCE' | 'MISSING';
  matchedSkillId: Types.ObjectId | null;
  matchVia: 'EXACT' | 'HIERARCHY' | 'RELATED' | 'NONE';
  matchStrength: number;
  contribution: number;
  reasonCode: string;
}

export interface ICvFinding {
  ruleId: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  message: string;
  suggestion: string;
}

export interface ILearningPlanItem {
  skillId: Types.ObjectId;
  priority: 'High' | 'Medium' | 'Low';
  gapScore: number;
  resourceIds: Types.ObjectId[];
}

export interface IFitAssessment extends Document {
  userId: Types.ObjectId;
  candidateProfileId: Types.ObjectId;
  jobProfileId: Types.ObjectId;
  fitPolicyVersion: number;
  inputsHash: string;
  score: number;
  band: 'STRONG' | 'MODERATE' | 'STRETCH' | 'MISMATCH';
  mustCoverage: number;
  niceCoverage: number;
  seniorityDelta: number;
  hasBlocker: boolean;
  breakdown: IFitBreakdownItem[];
  extraStrengths: Types.ObjectId[];
  cvFindings: ICvFinding[];
  learningPlan: ILearningPlanItem[];
  recommendedMode: 'TARGET' | 'CALIBRATED' | 'GAP_FOCUSED';
  degradedInputs: boolean;
  acknowledgedAt: Date | null;
  computedAt: Date;
  engineVersion: string;
  createdAt: Date;
  updatedAt: Date;
}

const fitAssessmentSchema = new Schema<IFitAssessment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    candidateProfileId: { type: Schema.Types.ObjectId, ref: 'CandidateProfile', required: true },
    jobProfileId: { type: Schema.Types.ObjectId, ref: 'JobRequirementProfile', required: true },
    fitPolicyVersion: { type: Number, required: true },
    inputsHash: { type: String, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    band: { type: String, enum: ['STRONG', 'MODERATE', 'STRETCH', 'MISMATCH'], required: true },
    mustCoverage: { type: Number, required: true, min: 0, max: 1 },
    niceCoverage: { type: Number, required: true, min: 0, max: 1 },
    seniorityDelta: { type: Number, required: true },
    hasBlocker: { type: Boolean, required: true, default: false },
    breakdown: [
      {
        _id: false,
        requirementId: { type: String, required: true },
        status: { type: String, enum: ['MET', 'PARTIAL', 'WEAK_EVIDENCE', 'MISSING'], required: true },
        matchedSkillId: { type: Schema.Types.ObjectId, ref: 'SkillNode', default: null },
        matchVia: { type: String, enum: ['EXACT', 'HIERARCHY', 'RELATED', 'NONE'], required: true },
        matchStrength: { type: Number, required: true },
        contribution: { type: Number, required: true },
        reasonCode: { type: String, required: true },
      },
    ],
    extraStrengths: [{ type: Schema.Types.ObjectId, ref: 'SkillNode' }],
    cvFindings: [
      {
        _id: false,
        ruleId: { type: String, required: true },
        severity: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'], required: true },
        message: { type: String, required: true, maxlength: 500 },
        suggestion: { type: String, required: true, maxlength: 500 },
      },
    ],
    learningPlan: [
      {
        _id: false,
        skillId: { type: Schema.Types.ObjectId, ref: 'SkillNode', required: true },
        priority: { type: String, enum: ['High', 'Medium', 'Low'], required: true },
        gapScore: { type: Number, required: true },
        resourceIds: [{ type: Schema.Types.ObjectId, ref: 'LearningResource' }],
      },
    ],
    recommendedMode: { type: String, enum: ['TARGET', 'CALIBRATED', 'GAP_FOCUSED'], required: true },
    degradedInputs: { type: Boolean, required: true, default: false },
    acknowledgedAt: { type: Date, default: null },
    computedAt: { type: Date, required: true, default: () => new Date() },
    engineVersion: { type: String, required: true },
  },
  { timestamps: true }
);

fitAssessmentSchema.index({ userId: 1, inputsHash: 1 }, { unique: true });
fitAssessmentSchema.index({ userId: 1, computedAt: -1 });

const FitAssessment = mongoose.model<IFitAssessment>('FitAssessment', fitAssessmentSchema);

export default FitAssessment;
