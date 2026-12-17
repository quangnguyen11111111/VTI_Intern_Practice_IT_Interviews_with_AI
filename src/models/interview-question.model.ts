// Tác dụng: Bảng câu hỏi của một phiên phỏng vấn (nội dung, giai đoạn, nguồn gốc: ngân hàng / CV /
//   AI).
import mongoose, { Schema, Document } from 'mongoose';
import { QuestionBankItemType } from './question-bank-item.model';

export type QuestionProvenanceSource = 'VERIFY_CLAIMED' | 'PROBE_GAP' | 'CV_GROUNDED' | 'GENERIC' | 'AI_DRAFT';

// Giai doan cua buoi phong van mo phong: mo dau -> du an trong CV -> ky thuat theo JD -> tinh huong
// -> (phien hoi thoai) cau ket "ban co cau hoi gi cho chung toi khong" (CLOSING, khong cham diem).
export type InterviewQuestionPhase = 'OPENING' | 'CV_DEEP_DIVE' | 'JD_TECHNICAL' | 'SCENARIO' | 'CLOSING';
export const INTERVIEW_QUESTION_PHASES: InterviewQuestionPhase[] = ['OPENING', 'CV_DEEP_DIVE', 'JD_TECHNICAL', 'SCENARIO', 'CLOSING'];

// Phien hoi thoai: MAIN = chu de chinh, FOLLOW_UP = cau hoi noi tiep dao sau cau chinh,
// CLOSING = cau ket (khong cham). Phien cu khong co truong nay (null).
export type InterviewQuestionKind = 'MAIN' | 'FOLLOW_UP' | 'CLOSING';
export const INTERVIEW_QUESTION_KINDS: InterviewQuestionKind[] = ['MAIN', 'FOLLOW_UP', 'CLOSING'];

// Ban chup followUps cua cau trong kho tai thoi diem hoi (de quyet dinh hoi noi tiep, 0 token).
// F-06: kem muc dich (GAP/DEEPEN) va y chinh nham toi, de chon cau noi tiep theo y con thieu.
// CLARIFY-1 (14/12/2026): mot lan ung vien hoi lai ve cau hoi. outcome: CLARIFIED = da lam ro, DECLINED = xin dap an /
//   goi y nen tu choi, LIMIT = het luot hoi lai. source: AI hoac TEMPLATE (cau mau 0 token). trigger: AUTO = server tu
//   nhan ra tu noi dung, EXPLICIT = ung vien bam nut "Hoi lai".
// REDIRECT-1 (14/12/2026): REDIRECTED = cau tra loi lac de, nguoi phong van keo lai ve cau hoi (ask = cau tra loi
//   lac de, toi da 5000 ky tu nhu cau tra loi; khong tinh vao luot hoi lai).
export const CLARIFICATION_OUTCOMES = ['CLARIFIED', 'DECLINED', 'LIMIT', 'REDIRECTED'] as const;
export type ClarificationOutcome = (typeof CLARIFICATION_OUTCOMES)[number];
export interface IInterviewQuestionClarification {
  ask: string;
  reply: { en: string; vi: string };
  outcome: ClarificationOutcome;
  source: 'AI' | 'TEMPLATE';
  trigger: 'AUTO' | 'EXPLICIT';
  inputMode?: 'TEXT' | 'VOICE' | 'MIXED';
  at: Date;
}

export interface IInterviewQuestionFollowUp {
  whenCoverageBelow: number;
  text: { en: string; vi: string };
  purpose?: 'GAP' | 'DEEPEN';
  targetKeyPointId?: string | null;
}

export interface IQuestionProvenance {
  source: QuestionProvenanceSource;
  requirementId: string | null;
  cvProjectIndex: number | null;
  // MATCH-5: mã băm câu mới viết trong CV theo JD mà câu hỏi này kiểm chứng, để buổi sau hỏi câu khác.
  cvClaimKey?: string | null;
  // Nhan ngan hien cho ung vien: cau hoi nay hoi ve dieu gi trong CV/JD.
  contextLabel?: { en: string; vi: string } | null;
}

export interface IInterviewQuestionExpectedKeyPoint {
  id: string;
  label: { en: string; vi: string };
  weight: number;
  required: boolean;
  aliases: string[];
  // F-01 (30/11/2026): phat bieu SAI hay gap (ban sao tu QuestionBankItem), AnswerAssessor dung de nhan ra cau noi sai.
  misconceptions?: string[];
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
  phase: InterviewQuestionPhase | null;
  // --- Phien hoi thoai theo luot (null/empty o phien cu).
  kind: InterviewQuestionKind | null;
  parentQuestionId: mongoose.Types.ObjectId | null;
  // Loi dan cua nguoi phong van truoc cau hoi (vd "Cam on ban. Gio minh chuyen sang...").
  interviewerLead: { en: string; vi: string } | null;
  followUps: IInterviewQuestionFollowUp[];
  // Do phu y chinh uoc luong cuc bo (0-1) sau khi tra loi; khong phai diem chinh thuc.
  localCoverage: number | null;
  askedAt: Date | null;
  answeredAt: Date | null;
  answerInputMode?: 'TEXT' | 'VOICE' | 'MIXED' | null;
  // CLARIFY-1: cac lan ung vien hoi lai ve cau nay truoc khi tra loi (khong tinh la tra loi, khong cham diem).
  clarifications?: IInterviewQuestionClarification[];
  // CLOSE-1: chi o cau ket: loi cuoi cua nguoi phong van (tra loi cau hoi cua ung vien neu co + chao ket).
  interviewerReply?: { en: string; vi: string; source: 'AI' | 'TEMPLATE' } | null;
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
    misconceptions: { type: [String], default: [] },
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
    cvClaimKey: { type: String, default: null },
    contextLabel: {
      type: new Schema(
        {
          en: { type: String, required: true, trim: true, maxlength: 200 },
          vi: { type: String, required: true, trim: true, maxlength: 200 },
        },
        { _id: false }
      ),
      default: null,
    },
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
    phase: { type: String, enum: [...INTERVIEW_QUESTION_PHASES, null], default: null },
    kind: { type: String, enum: [...INTERVIEW_QUESTION_KINDS, null], default: null },
    parentQuestionId: { type: Schema.Types.ObjectId, ref: 'InterviewQuestion', default: null },
    interviewerLead: {
      type: new Schema(
        {
          en: { type: String, required: true, trim: true, maxlength: 500 },
          vi: { type: String, required: true, trim: true, maxlength: 500 },
        },
        { _id: false }
      ),
      default: null,
    },
    followUps: {
      type: [
        new Schema(
          {
            whenCoverageBelow: { type: Number, required: true, min: 0, max: 1 },
            text: {
              en: { type: String, required: true, trim: true },
              vi: { type: String, required: true, trim: true },
            },
            purpose: { type: String, enum: ['GAP', 'DEEPEN'], default: 'GAP' },
            targetKeyPointId: { type: String, default: null },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    localCoverage: { type: Number, min: 0, max: 1, default: null },
    askedAt: { type: Date, default: null },
    answeredAt: { type: Date, default: null },
    // P4-21: cau tra loi duoc go, noi, hay ca hai (null = chua tra loi / bo qua / phien cu).
    answerInputMode: { type: String, enum: ['TEXT', 'VOICE', 'MIXED', null], default: null },
    // CLOSE-1: loi cuoi cua nguoi phong van o cau ket (xem IInterviewQuestion.interviewerReply).
    interviewerReply: {
      type: new Schema(
        {
          en: { type: String, required: true, trim: true, maxlength: 1500 },
          vi: { type: String, required: true, trim: true, maxlength: 1500 },
          source: { type: String, enum: ['AI', 'TEMPLATE'], required: true },
        },
        { _id: false }
      ),
      default: null,
    },
    // CLARIFY-1: lan hoi lai + loi lam ro cua nguoi phong van (xem IInterviewQuestionClarification).
    clarifications: {
      type: [
        new Schema(
          {
            ask: { type: String, required: true, trim: true, maxlength: 5000 },
            reply: {
              en: { type: String, required: true, trim: true, maxlength: 800 },
              vi: { type: String, required: true, trim: true, maxlength: 800 },
            },
            outcome: { type: String, enum: CLARIFICATION_OUTCOMES, required: true },
            source: { type: String, enum: ['AI', 'TEMPLATE'], required: true },
            trigger: { type: String, enum: ['AUTO', 'EXPLICIT'], required: true },
            inputMode: { type: String, enum: ['TEXT', 'VOICE', 'MIXED'], default: 'TEXT' },
            at: { type: Date, required: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  {
    timestamps: true
  }
);

InterviewQuestionSchema.index({ sessionId: 1, order: 1 }, { unique: true });
InterviewQuestionSchema.index({ bankItemId: 1 });
export const InterviewQuestionModel = mongoose.model<IInterviewQuestionDocument>('InterviewQuestion', InterviewQuestionSchema);
