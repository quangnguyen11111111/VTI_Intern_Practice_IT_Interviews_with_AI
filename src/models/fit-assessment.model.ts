// Tác dụng: Bảng kết quả đánh giá độ phù hợp CV ↔ JD: điểm, chi tiết từng yêu cầu, lỗ hổng, lỗi CV, kế
//   hoạch học, bản nháp CV theo JD, và (FITJ-3) phán quyết của người phán AI từng yêu cầu (mức, câu trích, lý do).
import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IFitBreakdownItem {
  requirementId: string;
  status: 'MET' | 'PARTIAL' | 'WEAK_EVIDENCE' | 'MISSING' | 'UNVERIFIABLE';
  matchedSkillId: Types.ObjectId | null;
  matchVia: 'EXACT' | 'HIERARCHY' | 'RELATED' | 'NONE';
  matchStrength: number;
  contribution: number;
  reasonCode: string;
  /** FITJ-3: có khi m của yêu cầu lấy từ phán quyết của người phán (xem `requirementJudgments`). */
  judgeLevel?: FitJudgeLevel | null;
}

export type FitJudgeLevel = 'DU' | 'MOT_PHAN' | 'CHUYEN_DOI' | 'KHONG_CO';

/**
 * FITJ-3: phán quyết (trung vị của các lần gọi) cho một yêu cầu JD. `quote` là câu trích từ hồ sơ CV đã bóc tách (đã
 * kiểm có thật); hiện trên báo cáo làm bằng chứng. Dùng lại khi tính điểm ước tính CV theo JD (0 token).
 */
export interface IRequirementJudgment {
  requirementId: string;
  level: FitJudgeLevel;
  /** Câu trích chỉ nằm ở mục Kỹ năng: tính như kỹ năng chỉ liệt kê (F-05). */
  listedOnly: boolean;
  quote: string | null;
  reason: string;
  /** Mức của từng lần gọi hợp lệ, để xem độ đồng thuận. */
  votes: FitJudgeLevel[];
}

/** FITJ-3: người phán có chạy không, chạy được mấy lần. mode OFF = tắt / đầu vào LEXICAL; FALLBACK = AI lỗi, dùng công thức. */
export interface IFitJudgeMeta {
  mode: 'AI' | 'FALLBACK' | 'OFF';
  reasonCode: string | null;
  runs: number;
  validRuns: number;
  promptVersion: string | null;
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

export interface IGapLocation {
  kind: 'EXPERIENCE' | 'PROJECT' | 'SKILL_SECTION';
  index: number;
  title: string;
}

export interface IGapAction {
  requirementId: string;
  type: 'SURFACE' | 'RENAME' | 'QUANTIFY' | 'CONFIRM' | 'LEARN';
  necessity: 'MUST' | 'NICE' | 'PLUS';
  reasonCode: string;
  targetSkillId: Types.ObjectId | null;
  matchedSkillId: Types.ObjectId | null;
  locations: IGapLocation[];
  estimatedGain: number;
  projectedScore: number;
  projectedBand: 'STRONG' | 'MODERATE' | 'STRETCH' | 'MISMATCH';
  confirmation: 'HAVE' | 'NOT_HAVE' | null;
}

export interface IRequirementConfirmation {
  requirementId: string;
  answer: 'HAVE' | 'NOT_HAVE';
  answeredAt: Date;
}

export interface IRewriteSuggestionItem {
  original: string;
  suggested: string;
  rationale: string;
  placeholders: string[];
  /** MATCH-2 bước 4: gạch đầu dòng của bản nháp mà câu này viết lại (null = câu mới / luồng từng dòng). */
  replaces?: string | null;
}

export interface IRewriteSuggestion {
  requirementId: string;
  actionType: 'SURFACE' | 'RENAME' | 'QUANTIFY';
  mode: 'AI' | 'TEMPLATE';
  items: IRewriteSuggestionItem[];
  rejectedCount: number;
  createdAt: Date;
}

/** One experience/project block of a tailored CV draft. */
export interface ITailoredCvEntry {
  title: string;
  /** Company for an experience, role for a project. */
  subtitle: string;
  period: string;
  technologies: string[];
  bullets: string[];
}

/**
 * CV draft the user writes against this JD. User-authored text only: contact details are never
 * stored (they stay in the browser and are only used at export time).
 */
export interface ITailoredCv {
  headline: string;
  summary: string;
  skills: string[];
  achievements: string[];
  experiences: ITailoredCvEntry[];
  projects: ITailoredCvEntry[];
  educations: string[];
  certifications: string[];
  languages: string[];
  /** Câu đề xuất đã chèn vào CV nhưng người dùng chưa bấm Giữ / Bỏ (MATCH-6): chưa tính điểm, chưa dùng để phỏng vấn. */
  pending?: ITailoredCvPending[];
  updatedAt: Date;
}

/** Nhận ra câu theo nội dung (`text` trùng một gạch đầu dòng); `replaces` = câu gốc nó đã thay chỗ. */
export interface ITailoredCvPending {
  requirementId: string;
  actionType: string;
  text: string;
  replaces?: string;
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
  plusCoverage: number | null;
  domainMatch: number | null;
  seniorityDelta: number;
  hasBlocker: boolean;
  breakdown: IFitBreakdownItem[];
  /** FITJ-3: rỗng với báo cáo trước FIT-v3.0 hoặc khi người phán không chạy. */
  requirementJudgments: IRequirementJudgment[];
  judge: IFitJudgeMeta | null;
  extraStrengths: Types.ObjectId[];
  cvFindings: ICvFinding[];
  learningPlan: ILearningPlanItem[];
  gapActions: IGapAction[];
  confirmations: IRequirementConfirmation[];
  rewriteSuggestions: IRewriteSuggestion[];
  /** Latest earlier assessment of the same user against the same JD, for the before/after view. */
  previousAssessmentId: Types.ObjectId | null;
  recommendedMode: 'TARGET' | 'CALIBRATED' | 'GAP_FOCUSED';
  degradedInputs: boolean;
  acknowledgedAt: Date | null;
  tailoredCv: ITailoredCv | null;
  computedAt: Date;
  engineVersion: string;
  createdAt: Date;
  updatedAt: Date;
}

const FIT_JUDGE_LEVELS: FitJudgeLevel[] = ['DU', 'MOT_PHAN', 'CHUYEN_DOI', 'KHONG_CO'];

const fitJudgeMetaSchema = new Schema<IFitJudgeMeta>(
  {
    mode: { type: String, enum: ['AI', 'FALLBACK', 'OFF'], required: true },
    reasonCode: { type: String, maxlength: 60, default: null },
    runs: { type: Number, required: true, default: 0 },
    validRuns: { type: Number, required: true, default: 0 },
    promptVersion: { type: String, maxlength: 40, default: null },
  },
  { _id: false }
);

const tailoredCvEntrySchema = new Schema<ITailoredCvEntry>(
  {
    title: { type: String, maxlength: 200, default: '' },
    subtitle: { type: String, maxlength: 200, default: '' },
    period: { type: String, maxlength: 60, default: '' },
    technologies: { type: [String], default: [] },
    bullets: { type: [String], default: [] },
  },
  { _id: false }
);

const tailoredCvSchema = new Schema<ITailoredCv>(
  {
    headline: { type: String, maxlength: 200, default: '' },
    summary: { type: String, maxlength: 1500, default: '' },
    skills: { type: [String], default: [] },
    achievements: { type: [String], default: [] },
    experiences: { type: [tailoredCvEntrySchema], default: [] },
    projects: { type: [tailoredCvEntrySchema], default: [] },
    educations: { type: [String], default: [] },
    certifications: { type: [String], default: [] },
    languages: { type: [String], default: [] },
    pending: {
      type: [{ _id: false, requirementId: String, actionType: String, text: String, replaces: { type: String, default: undefined } }],
      default: undefined,
    },
    updatedAt: { type: Date, required: true },
  },
  { _id: false }
);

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
    plusCoverage: { type: Number, default: null, min: 0, max: 1 },
    domainMatch: { type: Number, default: null, min: 0, max: 1 },
    seniorityDelta: { type: Number, required: true },
    hasBlocker: { type: Boolean, required: true, default: false },
    breakdown: [
      {
        _id: false,
        requirementId: { type: String, required: true },
        status: { type: String, enum: ['MET', 'PARTIAL', 'WEAK_EVIDENCE', 'MISSING', 'UNVERIFIABLE'], required: true },
        matchedSkillId: { type: Schema.Types.ObjectId, ref: 'SkillNode', default: null },
        matchVia: { type: String, enum: ['EXACT', 'HIERARCHY', 'RELATED', 'NONE'], required: true },
        matchStrength: { type: Number, required: true },
        contribution: { type: Number, required: true },
        reasonCode: { type: String, required: true },
        judgeLevel: { type: String, enum: [...FIT_JUDGE_LEVELS, null], default: null },
      },
    ],
    requirementJudgments: [
      {
        _id: false,
        requirementId: { type: String, required: true },
        level: { type: String, enum: FIT_JUDGE_LEVELS, required: true },
        listedOnly: { type: Boolean, required: true, default: false },
        quote: { type: String, maxlength: 400, default: null },
        reason: { type: String, maxlength: 400, default: '' },
        votes: [{ type: String, enum: FIT_JUDGE_LEVELS }],
      },
    ],
    judge: { type: fitJudgeMetaSchema, default: null },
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
    gapActions: [
      {
        _id: false,
        requirementId: { type: String, required: true },
        type: { type: String, enum: ['SURFACE', 'RENAME', 'QUANTIFY', 'CONFIRM', 'LEARN'], required: true },
        necessity: { type: String, enum: ['MUST', 'NICE', 'PLUS'], required: true },
        reasonCode: { type: String, required: true },
        targetSkillId: { type: Schema.Types.ObjectId, ref: 'SkillNode', default: null },
        matchedSkillId: { type: Schema.Types.ObjectId, ref: 'SkillNode', default: null },
        locations: [
          {
            _id: false,
            kind: { type: String, enum: ['EXPERIENCE', 'PROJECT', 'SKILL_SECTION'], required: true },
            index: { type: Number, required: true },
            title: { type: String, maxlength: 200, default: '' },
          },
        ],
        estimatedGain: { type: Number, required: true },
        projectedScore: { type: Number, required: true },
        projectedBand: { type: String, enum: ['STRONG', 'MODERATE', 'STRETCH', 'MISMATCH'], required: true },
        confirmation: { type: String, enum: ['HAVE', 'NOT_HAVE', null], default: null },
      },
    ],
    confirmations: [
      {
        _id: false,
        requirementId: { type: String, required: true },
        answer: { type: String, enum: ['HAVE', 'NOT_HAVE'], required: true },
        answeredAt: { type: Date, required: true },
      },
    ],
    rewriteSuggestions: [
      {
        _id: false,
        requirementId: { type: String, required: true },
        actionType: { type: String, enum: ['SURFACE', 'RENAME', 'QUANTIFY'], required: true },
        mode: { type: String, enum: ['AI', 'TEMPLATE'], required: true },
        items: [
          {
            _id: false,
            original: { type: String, maxlength: 1000, default: '' },
            suggested: { type: String, required: true, maxlength: 600 },
            rationale: { type: String, maxlength: 300, default: '' },
            placeholders: { type: [String], default: [] },
            replaces: { type: String, maxlength: 300, default: null },
          },
        ],
        rejectedCount: { type: Number, default: 0 },
        createdAt: { type: Date, required: true },
      },
    ],
    previousAssessmentId: { type: Schema.Types.ObjectId, ref: 'FitAssessment', default: null },
    recommendedMode: { type: String, enum: ['TARGET', 'CALIBRATED', 'GAP_FOCUSED'], required: true },
    degradedInputs: { type: Boolean, required: true, default: false },
    acknowledgedAt: { type: Date, default: null },
    tailoredCv: { type: tailoredCvSchema, default: null },
    computedAt: { type: Date, required: true, default: () => new Date() },
    engineVersion: { type: String, required: true },
  },
  { timestamps: true }
);

fitAssessmentSchema.index({ userId: 1, inputsHash: 1 }, { unique: true });
fitAssessmentSchema.index({ userId: 1, computedAt: -1 });
fitAssessmentSchema.index({ userId: 1, jobProfileId: 1, computedAt: -1 });

const FitAssessment = mongoose.model<IFitAssessment>('FitAssessment', fitAssessmentSchema);

export default FitAssessment;
