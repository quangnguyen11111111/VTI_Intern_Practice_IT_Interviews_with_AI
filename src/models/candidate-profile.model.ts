// Tác dụng: Bảng hồ sơ ứng viên bóc tách từ CV (kỹ năng, kinh nghiệm, dự án, chất lượng file), cache
//   theo sourceHash.
import mongoose, { Schema, Document, Types } from 'mongoose';
import type { CvInterviewInsights } from '../services/ai/extraction-prompt';

export interface IParseQuality {
  charCount: number;
  hasTextLayer: boolean;
  interleavingScore: number;
  languageDetected: 'VI' | 'EN' | 'MIXED';
  confidence: number;
  warnings: string[];
}

export interface ICandidateSkill {
  skillId: Types.ObjectId;
  evidence: 'EXPLICIT' | 'INFERRED';
  source: 'SKILL_SECTION' | 'EXPERIENCE' | 'PROJECT' | 'EDUCATION' | 'CERT';
  yearsUsed: number | null;
  lastUsedYear: number | null;
  strength: number;
  mentions: number;
  // H3: ten/alias ky nang (hoac ky nang con) co trong chu CV khong. null = ho so cu / sua tay, chua hau kiem.
  textVerified?: boolean | null;
  // F-05: ky nang co nam o muc "Ky nang" cua CV khong (chi ban LEXICAL dien; source la noi co bang chung manh nhat).
  // null = AI boc tach / ho so cu: dung source === 'SKILL_SECTION'.
  listedInSkillsSection?: boolean | null;
}

export interface ICandidateExperience {
  title: string;
  company: string;
  fromYear: number | null;
  toYear: number | null;
  skillIds: Types.ObjectId[];
  hasQuantifiedImpact: boolean;
  // MATCH-2 bước 3 (EXTRACT-v5): gạch đầu dòng gốc của công việc, đã che dữ liệu liên hệ. Hồ sơ cũ không có.
  //   Chỉ để điền sẵn bản nháp "CV theo JD"; Fit Engine KHÔNG đọc trường này.
  bullets?: string[];
}

export interface ICandidateProject {
  title: string;
  summary: string;
  skillIds: Types.ObjectId[];
  role: string | null;
}

export interface ICandidateEducation {
  degree: string | null;
  field: string | null;
  graduationYear: number | null;
}

export interface ICandidateCertification {
  name: string;
  year: number | null;
  skillIds: Types.ObjectId[];
}

export interface ICvQualityFinding {
  ruleId: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  skillId?: Types.ObjectId;
  context?: string;
}

export interface ICandidateProfile extends Document {
  userId: Types.ObjectId;
  label: string;
  sourceHash: string;
  // Mã băm bản đã chỉnh sửa (PATCH), null khi chưa sửa. Chỉ dùng cho khoá bộ đệm Fit; sourceHash giữ
  // nguyên mã băm chữ gốc để tải lại cùng tài liệu vẫn trúng bộ đệm bóc tách (P6-14).
  editHash?: string | null;
  sourceFormat: 'PDF' | 'DOCX' | 'PASTED';
  parseQuality: IParseQuality;
  totalYears: number | null;
  hasPortfolioLink: boolean;
  seniorityGuess: Types.ObjectId | null;
  targetRoleIds: Types.ObjectId[];
  skills: ICandidateSkill[];
  experiences: ICandidateExperience[];
  projects: ICandidateProject[];
  educations: ICandidateEducation[];
  certifications: ICandidateCertification[];
  cvQuality: { score: number; findings: ICvQualityFinding[] };
  unmappedTerms: string[];
  // Interviewer briefing extracted by AI (null in LEXICAL mode); used to ground interview questions.
  interviewInsights: CvInterviewInsights | null;
  extractorVersion: string;
  extractionMode: 'AI' | 'LEXICAL';
  rawTextTtlAt: Date | null;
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

const candidateProfileSchema = new Schema<ICandidateProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    label: { type: String, required: true, trim: true, maxlength: 120 },
    sourceHash: { type: String, required: true },
    editHash: { type: String, default: null },
    sourceFormat: { type: String, enum: ['PDF', 'DOCX', 'PASTED'], required: true },
    parseQuality: { type: parseQualitySchema, required: true },
    totalYears: { type: Number, default: null },
    hasPortfolioLink: { type: Boolean, default: false },
    seniorityGuess: { type: Schema.Types.ObjectId, ref: 'Level', default: null },
    targetRoleIds: [{ type: Schema.Types.ObjectId, ref: 'Role' }],
    skills: [
      {
        _id: false,
        skillId: { type: Schema.Types.ObjectId, ref: 'SkillNode', required: true },
        evidence: { type: String, enum: ['EXPLICIT', 'INFERRED'], required: true },
        source: {
          type: String,
          enum: ['SKILL_SECTION', 'EXPERIENCE', 'PROJECT', 'EDUCATION', 'CERT'],
          required: true,
        },
        yearsUsed: { type: Number, default: null },
        lastUsedYear: { type: Number, default: null },
        strength: { type: Number, required: true, min: 0, max: 1 },
        mentions: { type: Number, required: true, min: 0 },
        textVerified: { type: Boolean, default: null },
        listedInSkillsSection: { type: Boolean, default: null },
      },
    ],
    experiences: [
      {
        _id: false,
        title: { type: String, trim: true, maxlength: 200 },
        company: { type: String, trim: true, maxlength: 200, default: '[REDACTED]' },
        fromYear: { type: Number, default: null },
        toYear: { type: Number, default: null },
        skillIds: [{ type: Schema.Types.ObjectId, ref: 'SkillNode' }],
        hasQuantifiedImpact: { type: Boolean, default: false },
        bullets: {
          type: [{ type: String, trim: true, maxlength: 300 }],
          default: [],
          validate: [(v: string[]) => v.length <= 8, 'Tối đa 8 gạch đầu dòng mỗi công việc'],
        },
      },
    ],
    projects: [
      {
        _id: false,
        title: { type: String, trim: true, maxlength: 200 },
        summary: { type: String, trim: true, maxlength: 1000 },
        skillIds: [{ type: Schema.Types.ObjectId, ref: 'SkillNode' }],
        role: { type: String, trim: true, maxlength: 120, default: null },
      },
    ],
    educations: [
      {
        _id: false,
        degree: { type: String, trim: true, maxlength: 120, default: null },
        field: { type: String, trim: true, maxlength: 120, default: null },
        graduationYear: { type: Number, default: null },
      },
    ],
    certifications: [
      {
        _id: false,
        name: { type: String, trim: true, maxlength: 200 },
        year: { type: Number, default: null },
        skillIds: [{ type: Schema.Types.ObjectId, ref: 'SkillNode' }],
      },
    ],
    cvQuality: {
      score: { type: Number, default: 100, min: 0, max: 100 },
      findings: [
        {
          _id: false,
          ruleId: { type: String, required: true },
          severity: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'], required: true },
          skillId: { type: Schema.Types.ObjectId, ref: 'SkillNode' },
          context: { type: String, maxlength: 500 },
        },
      ],
    },
    unmappedTerms: { type: [String], default: [] },
    interviewInsights: { type: Schema.Types.Mixed, default: null },
    extractorVersion: { type: String, required: true },
    extractionMode: { type: String, enum: ['AI', 'LEXICAL'], required: true },
    rawTextTtlAt: { type: Date, default: null },
    status: { type: String, enum: ['ACTIVE', 'ARCHIVED'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

candidateProfileSchema.index({ userId: 1, sourceHash: 1 }, { unique: true });
candidateProfileSchema.index({ userId: 1, status: 1, updatedAt: -1 });
candidateProfileSchema.index({ rawTextTtlAt: 1 }, { expireAfterSeconds: 0 });

const CandidateProfile = mongoose.model<ICandidateProfile>('CandidateProfile', candidateProfileSchema);

export default CandidateProfile;
