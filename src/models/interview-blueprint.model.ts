// Tác dụng: Bảng khung cấu trúc buổi phỏng vấn: số câu theo loại và độ khó cho từng vị trí + cấp độ.
import mongoose, { Schema, Document, Types } from 'mongoose';
import { QuestionBankItemType } from './question-bank-item.model';

export type InterviewBlueprintStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

// v2.1: phan phoi MUC TIEU cho tung bac do kho, khong phai rang buoc khop chinh xac.
// QuestionSelectionService (P2-6) duoc phep lech +-1 slot moi bac; AdaptivePlanner (P2-9.1)
// dieu chinh phan phoi nay theo man trinh dien thuc te. Tong 5 bac van phai bang questionCount.
export interface IDifficultyMatrix {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
}

export type ITypeQuota = Partial<Record<QuestionBankItemType, number>>;

export interface IQuestionMix {
  verifyClaimed: number;
  probeGap: number;
  cvGrounded: number;
}

export interface IInterviewBlueprint extends Document {
  name: string;
  roleId: Types.ObjectId;
  levelId: Types.ObjectId;
  status: InterviewBlueprintStatus;
  questionCount: number;
  difficultyMatrix: IDifficultyMatrix;
  typeQuota: ITypeQuota;
  minTechCoverage: number;
  recencyCooldownSessions: number;
  probeBudget: number;
  questionMix: IQuestionMix | null;
  createdBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const questionMixSchema = new Schema<IQuestionMix>(
  {
    verifyClaimed: { type: Number, required: true, min: 0, max: 1 },
    probeGap: { type: Number, required: true, min: 0, max: 1 },
    cvGrounded: { type: Number, required: true, min: 0, max: 1 },
  },
  { _id: false }
);

const interviewBlueprintSchema = new Schema<IInterviewBlueprint>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    levelId: { type: Schema.Types.ObjectId, ref: 'Level', required: true },
    status: { type: String, enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'], default: 'DRAFT' },
    questionCount: { type: Number, required: true, min: 1 },
    difficultyMatrix: {
      1: { type: Number, required: true, min: 0, default: 0 },
      2: { type: Number, required: true, min: 0, default: 0 },
      3: { type: Number, required: true, min: 0, default: 0 },
      4: { type: Number, required: true, min: 0, default: 0 },
      5: { type: Number, required: true, min: 0, default: 0 },
    },
    typeQuota: {
      THEORY: { type: Number, min: 0, default: 0 },
      PRACTICAL: { type: Number, min: 0, default: 0 },
      PROJECT: { type: Number, min: 0, default: 0 },
      SCENARIO: { type: Number, min: 0, default: 0 },
      SYSTEM_DESIGN: { type: Number, min: 0, default: 0 },
      DEBUG: { type: Number, min: 0, default: 0 },
      MCQ: { type: Number, min: 0, default: 0 },
      DISCOVERY: { type: Number, min: 0, default: 0 },
    },
    minTechCoverage: { type: Number, required: true, min: 0 },
    recencyCooldownSessions: { type: Number, required: true, min: 0 },
    probeBudget: { type: Number, required: true, min: 0 },
    questionMix: { type: questionMixSchema, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

interviewBlueprintSchema.index({ roleId: 1, levelId: 1, status: 1 });

interviewBlueprintSchema.pre('validate', function (this: IInterviewBlueprint) {
  const matrix = this.difficultyMatrix;
  const totalSlots = matrix[1] + matrix[2] + matrix[3] + matrix[4] + matrix[5];
  if (totalSlots !== this.questionCount) {
    throw new Error('InterviewBlueprint.difficultyMatrix phải có tổng bằng questionCount');
  }

  if (this.questionMix) {
    const totalMix = this.questionMix.verifyClaimed + this.questionMix.probeGap + this.questionMix.cvGrounded;
    if (Math.abs(totalMix - 1) > 1e-6) {
      throw new Error('InterviewBlueprint.questionMix phải có tổng bằng 1.0');
    }
  }
});

const InterviewBlueprint = mongoose.model<IInterviewBlueprint>('InterviewBlueprint', interviewBlueprintSchema);

export default InterviewBlueprint;
