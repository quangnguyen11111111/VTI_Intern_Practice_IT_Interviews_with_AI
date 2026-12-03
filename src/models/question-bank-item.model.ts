// Tác dụng: Bảng ngân hàng câu hỏi: nội dung song ngữ, loại, độ khó, ý chính cần có, câu hỏi nối tiếp,
//   trạng thái duyệt.
import mongoose, { Schema, Document, Types } from 'mongoose';

export type QuestionBankItemDifficulty = 1 | 2 | 3 | 4 | 5;

export type QuestionBankItemType =
  | 'THEORY'
  | 'PRACTICAL'
  | 'PROJECT'
  | 'SCENARIO'
  | 'SYSTEM_DESIGN'
  | 'DEBUG'
  | 'MCQ'
  | 'DISCOVERY';

export type QuestionBankItemSource = 'CURATED' | 'AI_DRAFT';

export type QuestionBankItemStatus = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'RETIRED';

export interface IExpectedKeyPoint {
  id: string;
  label: { en: string; vi: string };
  weight: number;
  required: boolean;
  aliases: string[];
  // F-01 (30/11/2026): phat bieu SAI hay gap, cu phap "cum + cum" (xem seeds/question-bank-misconceptions.data.ts).
  misconceptions?: string[];
  skillId: Types.ObjectId | null;
}

// F-06 (30/11/2026): muc dich cua cau noi tiep. GAP = hoi lai y chinh con thieu (targetKeyPointId),
// DEEPEN = dao sau khi ung vien tra loi tot (STRONG). Du lieu cu khong co truong nay = GAP.
export type FollowUpPurpose = 'GAP' | 'DEEPEN';
export const FOLLOW_UP_PURPOSES: FollowUpPurpose[] = ['GAP', 'DEEPEN'];

export interface IQuestionFollowUp {
  whenCoverageBelow: number;
  questionRef: Types.ObjectId | null;
  text: { en: string; vi: string };
  purpose?: FollowUpPurpose;
  // id y chinh (vd "KP-2") ma cau noi tiep GAP nham toi; null = khong gan y cu the.
  targetKeyPointId?: string | null;
}

export interface IMcqOption {
  label: { en: string; vi: string };
  isCorrect: boolean;
}

export interface IQuestionReviewCriterion {
  key: string;
  label: string;
  passed: boolean;
  message: string;
}

export type QuestionReviewRecommendation = 'APPROVE' | 'NEEDS_EDIT' | 'REJECT';

export interface IQuestionReviewResult {
  score: number;
  recommendation: QuestionReviewRecommendation;
  criteria: IQuestionReviewCriterion[];
  reviewedAt: Date;
}

export interface IQuestionBankItemStats {
  timesAsked: number;
  avgScore: number;
  pValue: number;
  discriminationIndex: number;
  lastComputedAt: Date | null;
}

export interface IQuestionBankItem extends Document {
  code: string;
  content: { en: string; vi: string };
  roleIds: Types.ObjectId[];
  levelIds: Types.ObjectId[];
  technologyIds: Types.ObjectId[];
  skillIds: Types.ObjectId[];
  difficulty: QuestionBankItemDifficulty;
  type: QuestionBankItemType;
  estimatedSeconds: number;
  expectedKeyPoints: IExpectedKeyPoint[];
  followUps: IQuestionFollowUp[];
  mcqOptions: IMcqOption[];
  modelAnswer: { en: string; vi: string };
  stats: IQuestionBankItemStats;
  source: QuestionBankItemSource;
  status: QuestionBankItemStatus;
  createdBy: Types.ObjectId | null;
  reviewedBy: Types.ObjectId | null;
  reviewedAt: Date | null;
  aiReview: IQuestionReviewResult | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const expectedKeyPointSchema = new Schema<IExpectedKeyPoint>(
  {
    id: { type: String, required: true },
    label: {
      en: { type: String, required: true, trim: true },
      vi: { type: String, required: true, trim: true },
    },
    weight: { type: Number, required: true, min: 0, max: 1 },
    required: { type: Boolean, required: true, default: false },
    aliases: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
    misconceptions: { type: [{ type: String, trim: true, lowercase: true }], default: [] },
    skillId: { type: Schema.Types.ObjectId, ref: 'SkillNode', default: null },
  },
  { _id: false }
);

const followUpSchema = new Schema<IQuestionFollowUp>(
  {
    whenCoverageBelow: { type: Number, required: true, min: 0, max: 1 },
    questionRef: { type: Schema.Types.ObjectId, ref: 'QuestionBankItem', default: null },
    text: {
      en: { type: String, required: true, trim: true },
      vi: { type: String, required: true, trim: true },
    },
    purpose: { type: String, enum: FOLLOW_UP_PURPOSES, default: 'GAP' },
    targetKeyPointId: { type: String, default: null },
  },
  { _id: false }
);

const mcqOptionSchema = new Schema<IMcqOption>(
  {
    label: {
      en: { type: String, required: true, trim: true },
      vi: { type: String, required: true, trim: true },
    },
    isCorrect: { type: Boolean, required: true, default: false },
  },
  { _id: false }
);

const reviewCriterionSchema = new Schema<IQuestionReviewCriterion>(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    passed: { type: Boolean, required: true },
    message: { type: String, required: true },
  },
  { _id: false }
);

const reviewResultSchema = new Schema<IQuestionReviewResult>(
  {
    score: { type: Number, required: true, min: 0, max: 100 },
    recommendation: { type: String, enum: ['APPROVE', 'NEEDS_EDIT', 'REJECT'], required: true },
    criteria: { type: [reviewCriterionSchema], default: [] },
    reviewedAt: { type: Date, required: true },
  },
  { _id: false }
);

const statsSchema = new Schema<IQuestionBankItemStats>(
  {
    timesAsked: { type: Number, default: 0, min: 0 },
    avgScore: { type: Number, default: 0 },
    pValue: { type: Number, default: 0 },
    discriminationIndex: { type: Number, default: 0 },
    lastComputedAt: { type: Date, default: null },
  },
  { _id: false }
);

const questionBankItemSchema = new Schema<IQuestionBankItem>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    content: {
      en: { type: String, required: true, trim: true },
      vi: { type: String, required: true, trim: true },
    },
    roleIds: [{ type: Schema.Types.ObjectId, ref: 'Role' }],
    levelIds: [{ type: Schema.Types.ObjectId, ref: 'Level' }],
    technologyIds: [{ type: Schema.Types.ObjectId, ref: 'Technology' }],
    skillIds: [{ type: Schema.Types.ObjectId, ref: 'SkillNode' }],
    difficulty: { type: Number, required: true, min: 1, max: 5 },
    type: {
      type: String,
      enum: ['THEORY', 'PRACTICAL', 'PROJECT', 'SCENARIO', 'SYSTEM_DESIGN', 'DEBUG', 'MCQ', 'DISCOVERY'],
      required: true,
    },
    estimatedSeconds: { type: Number, required: true, min: 0 },
    expectedKeyPoints: { type: [expectedKeyPointSchema], default: [] },
    followUps: { type: [followUpSchema], default: [] },
    mcqOptions: { type: [mcqOptionSchema], default: [] },
    modelAnswer: {
      en: { type: String, required: true, trim: true },
      vi: { type: String, required: true, trim: true },
    },
    stats: { type: statsSchema, default: () => ({}) },
    source: { type: String, enum: ['CURATED', 'AI_DRAFT'], required: true },
    status: {
      type: String,
      enum: ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'RETIRED'],
      default: 'DRAFT',
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    aiReview: { type: reviewResultSchema, default: null },
    version: { type: Number, default: 1, min: 1 },
  },
  { timestamps: true }
);

// code is implicitly indexed by unique: true
// MongoDB only allows one array field per compound index ("parallel arrays"),
// so roleIds/levelIds/technologyIds/skillIds each get their own index with status.
questionBankItemSchema.index({ status: 1, roleIds: 1 });
questionBankItemSchema.index({ status: 1, levelIds: 1 });
questionBankItemSchema.index({ status: 1, technologyIds: 1 });
questionBankItemSchema.index({ status: 1, skillIds: 1 });
questionBankItemSchema.index({ 'stats.discriminationIndex': 1 });

const QuestionBankItem = mongoose.model<IQuestionBankItem>('QuestionBankItem', questionBankItemSchema);

export default QuestionBankItem;
