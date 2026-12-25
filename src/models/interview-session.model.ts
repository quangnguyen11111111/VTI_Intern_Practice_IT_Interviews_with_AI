// Tác dụng: Bảng phiên phỏng vấn: trạng thái, phiên bản, cấu hình, trạng thái hội thoại theo lượt, kết
//   quả.
import mongoose, {
  Schema,
  Document
} from 'mongoose';

import {
  InterviewStatus
} from '../domain/interview/types';

import {
  InterviewSetupPayload,
  ProvisionalEvaluation
} from '../domain/interview/types';
import { ConversationState } from '../domain/interview/conversation';

export interface InterviewPromptVersion {
  promptId: string;
  version: number;
  language: 'EN' | 'VI';
}

export interface IInterviewSessionDocument
  extends Document {
  // DATA-1 (23/12/2026): ObjectId tham chieu users (truoc day luu String, chuyen bang
  // `npm run db:migrate-userid-objectid`). Tang service van dung chuoi hex qua mapToEntity.
  userId: mongoose.Types.ObjectId;
  status: InterviewStatus;
  version: number;
  rubricVersion: number;
  submissionVersion: number;
  activeOperationId?: mongoose.Types.ObjectId | null;
  failedStage?: 'GENERATION' | 'EVALUATION' | null;
  safeErrorCode?: string | null;
  // M2: phien bo do. USER = nguoi dung bam "Bo phien"; INACTIVE = job tu dong dong vi qua lau khong hoat dong.
  abandonedAt?: Date | null;
  abandonReason?: 'USER' | 'INACTIVE' | null;
  // M2: nguoi dung "Ket thuc som" va chon cham phan da tra loi -> diem chi tren so cau thuc te, khong vao analytics.
  endedEarly?: boolean;
  setupData: InterviewSetupPayload;
  // Phien hoi thoai theo luot; null voi phien bai thi 5 cau cu.
  conversation?: ConversationState | null;

  overallScore: number | null;
  // C1: diem SO BO (0 token, tu AnswerAssessor) khi AI cham loi het luot thu; xoa khi cham lai thanh cong.
  provisionalEvaluation?: ProvisionalEvaluation | null;
  dimensions: { name: string; score: number; reasoning: string }[] | null;
  learningPath: { 
    topic: { en: string; vi: string }; 
    priority: string; 
    suggestion: { en: string; vi: string } 
  }[] | null;

  // M1 (25/11/2026): phien ban prompt THAT da dung (hang so trong services/ai/*-prompt.ts), ghi boi
  // InterviewOperationProcessor. generation = null neu cau hoi lay het tu ngan hang (khong goi AI).
  aiPromptVersions?: { generation?: string | null; evaluation?: string | null } | null;
  // Cu (truoc M1): phien ban system prompt admin da publish; khong con ghi moi, giu cho phien cu.
  promptVersions?: {
    generation?: InterviewPromptVersion;
    evaluation?: InterviewPromptVersion;
    learningPath?: InterviewPromptVersion;
  };
  metadata?: {
    promptTokens: number;
    candidatesTokens: number;
    totalTokens: number;
  };

  createdAt: Date;
  updatedAt: Date;
  terminalAt?: Date;
  contentPurgeAt?: Date;
  contentPurgedAt?: Date;
  recordPurgeAt?: Date;
}

const InterviewSessionSchema = new Schema<IInterviewSessionDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false, // Legacy records remain readable; every repository create requires an authenticated owner.
    },
    status: {
      type: String,
      enum: ['PENDING', 'GENERATING', 'IN_PROGRESS', 'EVALUATING', 'COMPLETED', 'FAILED', 'ABANDONED'],
      default: 'PENDING',
      required: true
    },
    version: { type: Number, default: 0, min: 0, required: true },
    rubricVersion: { type: Number, default: 2, enum: [1, 2], required: true },
    submissionVersion: { type: Number, default: 0, min: 0, required: true },
    activeOperationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OperationRecord',
      default: null
    },
    failedStage: { type: String, enum: ['GENERATION', 'EVALUATION', null], default: null },
    safeErrorCode: { type: String, default: null },
    abandonedAt: { type: Date, default: null },
    abandonReason: { type: String, enum: ['USER', 'INACTIVE', null], default: null },
    endedEarly: { type: Boolean, default: false },
      terminalAt: { type: Date, default: null },
      contentPurgeAt: { type: Date, default: null },
      recordPurgeAt: { type: Date, default: null },
    setupData: {
      jobPosition: { type: String },
      level: { type: String },
      techStacks: [{ type: String }],
      jdText: { type: String, maxlength: 10000 },
      language: { type: String, enum: ['VI', 'EN'], default: 'VI' },
      secondsPerQuestion: { type: Number, min: 60, max: 600, default: 300 },
      strategy: { type: String, enum: ['STANDARD', 'ADAPTIVE'], default: 'STANDARD' },
      fitAssessmentId: { type: String, default: null },
      mode: { type: String, enum: ['TARGET', 'CALIBRATED', 'GAP_FOCUSED', null], default: null },
      targetJobTitle: { type: String, maxlength: 120, default: null },
      // 4.4: phien "Luyen chu de nay" — ky nang trong tam (SkillNode id).
      focusSkillIds: { type: [String], default: undefined },
      // 4.5: ban chup yeu cau JD luc tao phien (xem InterviewSetupPayload.jdSnapshot).
      jdSnapshot: {
        type: new Schema(
          {
            jobTitle: { type: String, maxlength: 120, default: null },
            seniority: { type: String, maxlength: 40, default: null },
            mustHaveSkills: { type: [{ type: String, maxlength: 80 }], default: [] },
            capturedAt: { type: Date, required: true },
          },
          { _id: false }
        ),
        default: undefined,
      }
    },
    conversation: {
      type: new Schema(
        {
          stage: { type: String, enum: ['MAIN', 'CLOSING', 'DONE'], required: true },
          // Moi o: {index, phase, fill, targetSource, targetDifficulty, preferredTypes, draft, questionId}.
          plan: { type: [Schema.Types.Mixed], default: [] },
          currentQuestionId: { type: String, default: null },
          mainAsked: { type: Number, default: 0, min: 0 },
          followUpsUsed: { type: Number, default: 0, min: 0 },
          aiProbesUsed: { type: Number, default: 0, min: 0 },
          replanCount: { type: Number, default: 0, min: 0 },
          difficultyShift: { type: Number, default: 0 },
          coverageHistory: { type: [Number], default: [] },
          skillSignals: {
            type: [
              new Schema(
                {
                  skillId: { type: String, required: true },
                  // F-03: them HIDDEN (ky nang the hien nhung CV khong ghi).
                  disposition: { type: String, enum: ['CONFIRMED', 'INFLATED', 'HIDDEN'], required: true },
                  signal: { type: Number, default: 0 },
                  onCv: { type: Boolean, default: null },
                },
                { _id: false }
              ),
            ],
            default: [],
          },
          usedBankItemIds: { type: [String], default: [] },
          // F-03: ky nang CV chup luc tao phien JD+CV; null = phien khong co CV.
          cvSkillIds: { type: [String], default: undefined },
          // CLARIFY-1: so lan ung vien hoi lai ve cau hoi trong ca phien.
          clarificationsUsed: { type: Number, default: 0, min: 0 },
        },
        { _id: false }
      ),
      default: null,
    },
    overallScore: {
      type: Number,
      default: null
    },
    provisionalEvaluation: {
      type: new Schema(
        {
          overallScore: { type: Number, min: 0, max: 10, required: true },
          items: [
            {
              _id: false,
              questionId: { type: Schema.Types.ObjectId, required: true },
              score: { type: Number, min: 0, max: 10, required: true },
              quality: { type: String, enum: ['STRONG', 'OK', 'WEAK', 'SKIPPED'], required: true },
              missingKeyPoints: { type: Number, min: 0, default: 0 },
            },
          ],
          computedAt: { type: Date, required: true },
        },
        { _id: false }
      ),
      default: null,
    },
    dimensions: [{
      name: { type: String },
      score: { type: Number },
      reasoning: { type: String }
    }],
    learningPath: [{
      topic: { 
        en: { type: String },
        vi: { type: String }
      },
      priority: { type: String, enum: ['High', 'Medium', 'Low'] },
      suggestion: { 
        en: { type: String },
        vi: { type: String }
      }
    }],
    aiPromptVersions: {
      generation: { type: String, default: null },
      evaluation: { type: String, default: null },
    },
    promptVersions: {
      generation: {
        promptId: { type: String },
        version: { type: Number, min: 1 },
        language: { type: String, enum: ['EN', 'VI'] }
      },
      evaluation: {
        promptId: { type: String },
        version: { type: Number, min: 1 },
        language: { type: String, enum: ['EN', 'VI'] }
      },
      learningPath: {
        promptId: { type: String },
        version: { type: Number, min: 1 },
        language: { type: String, enum: ['EN', 'VI'] }
      }
    },
    metadata: {
      promptTokens: { type: Number, default: 0 },
      candidatesTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 }
    }
  },
  {
    timestamps: true
  }
);

InterviewSessionSchema.index({ status: 1, contentPurgeAt: 1, _id: 1 });
InterviewSessionSchema.index({ status: 1, recordPurgeAt: 1, _id: 1 });
InterviewSessionSchema.index({
  userId: 1,
  createdAt: -1,
  _id: -1
});

export const InterviewSessionModel = mongoose.model<IInterviewSessionDocument>('InterviewSession', InterviewSessionSchema);
