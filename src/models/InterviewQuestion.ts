import mongoose, { Schema, Document } from 'mongoose';
import { QuestionBankItemType } from './QuestionBankItem';

export type QuestionProvenanceSource = 'VERIFY_CLAIMED' | 'PROBE_GAP' | 'CV_GROUNDED' | 'GENERIC' | 'AI_DRAFT';

export interface IQuestionProvenance {
  source: QuestionProvenanceSource;
  requirementId: string | null;
  cvProjectIndex: number | null;
}

export interface IInterviewQuestionExpectedKeyPoint {
  id: string;
  label: { en: string; vi: string };
  weight: number;
  required: boolean;
  aliases: string[];
  skillId: mongoose.Types.ObjectId | null;
}

export interface IInterviewQuestionDocument extends Document {
  sessionId: mongoose.Types.ObjectId;
  order: number;
  // P2-10 (v2.1): bac 1-5, dong bo voi QuestionBankItem.difficulty. Cau hoi tu tang 4 (AI_DRAFT)
  // duoc quy doi Easy/Medium/Hard -> 2/3/4 truoc khi snapshot.
  difficulty: number;
  content: {
    en: string;
    vi: string;
  };
  candidateAnswer: string | null;
  answerVersion: number;
  feedback: {
    en: string;
    vi: string;
  } | null;
  score: number | null;
  // P2-10: snapshot tu QuestionBankItem/CvGroundedQuestionBuilder/AI draft tai thoi diem chon —
  // la chi so do duoc bang may cho "cau hoi co bam CV/JD khong".
  bankItemId: mongoose.Types.ObjectId | null;
  skillIds: mongoose.Types.ObjectId[];
  expectedKeyPoints: IInterviewQuestionExpectedKeyPoint[];
  type: QuestionBankItemType | null;
  provenance: IQuestionProvenance | null;
  createdAt: Date;
  updatedAt: Date;
}

const expectedKeyPointSchema = new Schema<IInterviewQuestionExpectedKeyPoint>(
  {
    id: { type: String, required: true },
    label: {
      en: { type: String, required: true, trim: true },
      vi: { type: String, required: true, trim: true },
    },
    weight: { type: Number, required: true, min: 0, max: 1 },
    required: { type: Boolean, required: true, default: false },
    aliases: { type: [String], default: [] },
    skillId: { type: Schema.Types.ObjectId, ref: 'SkillNode', default: null },
  },
  { _id: false }
);

const provenanceSchema = new Schema<IQuestionProvenance>(
  {
    source: {
      type: String,
      enum: ['VERIFY_CLAIMED', 'PROBE_GAP', 'CV_GROUNDED', 'GENERIC', 'AI_DRAFT'],
      required: true,
    },
    requirementId: { type: String, default: null },
    cvProjectIndex: { type: Number, default: null },
  },
  { _id: false }
);

const InterviewQuestionSchema: Schema = new Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InterviewSession',
      required: true
    },
    ownerId: { type: String }, // New writes set this; legacy children remain scoped through their parent.
    order: {
      type: Number,
      required: true
    },
    difficulty: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    content: {
      en: { type: String, required: true },
      vi: { type: String, required: true }
    },
    candidateAnswer: {
      type: String,
      default: null
    },
    answerVersion: {
      type: Number,
      default: 0,
      min: 0
    },
    feedback: {
      en: { type: String },
      vi: { type: String }
    },
    score: {
      type: Number,
      default: null
    },
    bankItemId: { type: Schema.Types.ObjectId, ref: 'QuestionBankItem', default: null },
    skillIds: [{ type: Schema.Types.ObjectId, ref: 'SkillNode' }],
    expectedKeyPoints: { type: [expectedKeyPointSchema], default: [] },
    type: {
      type: String,
      enum: ['THEORY', 'PRACTICAL', 'PROJECT', 'SCENARIO', 'SYSTEM_DESIGN', 'DEBUG', 'MCQ', 'DISCOVERY', null],
      default: null,
    },
    provenance: { type: provenanceSchema, default: null },
  },
  {
    timestamps: true
  }
);

InterviewQuestionSchema.index({ sessionId: 1, order: 1 }, { unique: true });
InterviewQuestionSchema.index({ bankItemId: 1 });
export const InterviewQuestionModel = mongoose.model<IInterviewQuestionDocument>('InterviewQuestion', InterviewQuestionSchema);
