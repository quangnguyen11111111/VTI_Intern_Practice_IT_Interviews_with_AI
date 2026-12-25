// Tác dụng: Kiểu dùng chung cho luồng JD+CV → Fit, mirror model backend.
// Shared domain types for the P1 "JD + CV → độ phù hợp" flow.
// Mirrors backend models: CandidateProfile, JobRequirementProfile, FitAssessment, FitPolicy.
import { getLanguage, type Lang } from '../i18n/languageStore';
import { translate, type MessageKey } from '../i18n/translate';

export interface IParseQuality {
  charCount: number;
  hasTextLayer: boolean;
  interleavingScore: number;
  languageDetected: 'VI' | 'EN' | 'MIXED';
  confidence: number;
  warnings: string[];
}

// Some skill references come back populated with { _id, name } (see backend
// repositories that `.populate('...skillId', 'name')`), others stay as a
// plain ObjectId string. Use `skillRefId` / `skillRefLabel` below to read them.
export interface PopulatedSkillRef {
  _id: string;
  name: { en: string; vi: string };
}

export type SkillRef = string | PopulatedSkillRef;

export const skillRefId = (ref: SkillRef | null | undefined): string | null => {
  if (!ref) return null;
  return typeof ref === 'string' ? ref : ref._id;
};

// F-13: lay ten ky nang theo ngon ngu giao dien (lang), thieu thi lay ngon ngu con lai.
export const skillRefLabel = (
  ref: SkillRef | null | undefined,
  fallback?: string,
  lang: Lang = getLanguage()
): string => {
  const fallbackText = fallback ?? translate(lang, 'intake.skillFallback');
  if (!ref || typeof ref === 'string') return fallbackText;
  const other = lang === 'vi' ? 'en' : 'vi';
  return ref.name[lang] || ref.name[other] || fallbackText;
};

export type NecessityLevel = 'MUST' | 'NICE' | 'PLUS';
export type RequirementCategory = 'TECH' | 'EXPERIENCE' | 'EDUCATION' | 'SOFT' | 'LANGUAGE' | 'OTHER';

export interface IJobRequirement {
  id: string;
  rawLabel: string;
  skillIds: string[];
  necessity: NecessityLevel;
  minYears: number | null;
  weight: number;
  category: RequirementCategory;
}

// Interviewer briefing extracted by AI (backend: services/ai/extraction-prompt.ts). null in LEXICAL mode.
export type SeniorityLevel = 'INTERN' | 'FRESHER' | 'JUNIOR' | 'MIDDLE' | 'SENIOR' | 'LEAD' | 'MANAGER';

export interface TechStackInsight {
  languages: string[];
  frameworks: string[];
  databases: string[];
  cloudDevops: string[];
  tools: string[];
  others: string[];
}

export interface InterviewFocusArea {
  topic: string;
  reason: string | null;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface JdInterviewInsights {
  jobTitle: string | null;
  seniority: SeniorityLevel | null;
  minYearsOverall: number | null;
  workMode: 'ONSITE' | 'HYBRID' | 'REMOTE' | null;
  summary: string | null;
  techStack: TechStackInsight;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  softSkills: string[];
  languageRequirements: string[];
  domainKnowledge: string[];
  interviewFocusAreas: InterviewFocusArea[];
}

export interface CvProjectHighlight {
  name: string;
  role: string | null;
  teamSize: number | null;
  technologies: string[];
  responsibilities: string | null;
  challenges: string | null;
}

export interface CvInterviewInsights {
  currentTitle: string | null;
  seniority: SeniorityLevel | null;
  summary: string | null;
  primaryDomain: string | null;
  techStack: TechStackInsight;
  businessDomains: string[];
  keyAchievements: string[];
  projectHighlights: CvProjectHighlight[];
  strengths: string[];
  gapsToVerify: string[];
  languages: { language: string; level: string | null }[];
  softSkills: string[];
  interviewFocusAreas: InterviewFocusArea[];
}

export interface JobRequirementProfile {
  _id: string;
  userId: string;
  label: string;
  sourceHash: string;
  /** null khi chưa sửa; server đổi sau mỗi PATCH (khóa cache Fit, P6-14). */
  editHash?: string | null;
  sourceFormat: 'PDF' | 'DOCX' | 'PASTED';
  parseQuality: IParseQuality;
  roleId: string | null;
  levelId: string | null;
  domain: string | null;
  employmentType: string | null;
  location: string | null;
  requirements: IJobRequirement[];
  responsibilities: string[];
  benefits: string[];
  unmappedTerms: string[];
  interviewInsights?: JdInterviewInsights | null;
  extractorVersion: string;
  extractionMode: 'AI' | 'LEXICAL';
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
}

export type SkillEvidence = 'EXPLICIT' | 'INFERRED';
export type SkillSource = 'SKILL_SECTION' | 'EXPERIENCE' | 'PROJECT' | 'EDUCATION' | 'CERT';

export interface ICandidateSkill {
  skillId: SkillRef;
  evidence: SkillEvidence;
  source: SkillSource;
  yearsUsed: number | null;
  lastUsedYear: number | null;
  strength: number;
  mentions: number;
  // H3: false = AI ghi kỹ năng này nhưng không thấy tên nó trong chữ của CV (đã bị hạ bằng chứng). null = chưa kiểm.
  textVerified?: boolean | null;
  // F-05: kỹ năng có nằm ở mục "Kỹ năng" của CV không (chỉ bản bóc tách LEXICAL điền). null = dựa vào source.
  listedInSkillsSection?: boolean | null;
}

export interface ICandidateExperience {
  title: string;
  company: string;
  fromYear: number | null;
  toYear: number | null;
  skillIds: string[];
  hasQuantifiedImpact: boolean;
  /** Gạch đầu dòng gốc của công việc (bóc tách từ EXTRACT-v5); hồ sơ cũ không có. */
  bullets?: string[];
}

export interface ICandidateProject {
  title: string;
  summary: string;
  skillIds: string[];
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
  skillIds: string[];
}

export interface ICvQualityFinding {
  ruleId: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  skillId?: string;
  context?: string;
}

export interface CandidateProfile {
  _id: string;
  userId: string;
  label: string;
  sourceHash: string;
  /** null khi chưa sửa; server đổi sau mỗi PATCH (khóa cache Fit, P6-14). */
  editHash?: string | null;
  sourceFormat: 'PDF' | 'DOCX' | 'PASTED';
  parseQuality: IParseQuality;
  totalYears: number | null;
  hasPortfolioLink: boolean;
  seniorityGuess: string | null;
  targetRoleIds: string[];
  skills: ICandidateSkill[];
  experiences: ICandidateExperience[];
  projects: ICandidateProject[];
  educations: ICandidateEducation[];
  certifications: ICandidateCertification[];
  cvQuality: { score: number; findings: ICvQualityFinding[] };
  unmappedTerms: string[];
  interviewInsights?: CvInterviewInsights | null;
  extractorVersion: string;
  extractionMode: 'AI' | 'LEXICAL';
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
}

// UNVERIFIABLE: the CV gives no way to check it (soft skill, term outside the taxonomy); not scored.
export type FitBreakdownStatus = 'MET' | 'PARTIAL' | 'WEAK_EVIDENCE' | 'MISSING' | 'UNVERIFIABLE';
export type FitBand = 'STRONG' | 'MODERATE' | 'STRETCH' | 'MISMATCH';
export type InterviewPracticeMode = 'TARGET' | 'CALIBRATED' | 'GAP_FOCUSED';

export interface IFitBreakdownItem {
  requirementId: string;
  status: FitBreakdownStatus;
  matchedSkillId: SkillRef | null;
  matchVia: 'EXACT' | 'HIERARCHY' | 'RELATED' | 'NONE';
  matchStrength: number;
  contribution: number;
  reasonCode: string;
  /** FITJ-3: mức người phán AI cho yêu cầu này; null / không có = điểm tính bằng công thức. */
  judgeLevel?: FitJudgeLevel | null;
}

// FITJ-3 (backend: services/fit/FitRequirementJudge.ts, requirement-judgment.ts).
export type FitJudgeLevel = 'DU' | 'MOT_PHAN' | 'CHUYEN_DOI' | 'KHONG_CO';

export interface IRequirementJudgment {
  requirementId: string;
  level: FitJudgeLevel;
  /** Mọi câu trích ở mức này đều nằm ở mục Kỹ năng: chỉ tính một phần. */
  listedOnly: boolean;
  /** Câu trích nguyên văn từ CV (đã kiểm có trong CV); null khi KHONG_CO. */
  quote: string | null;
  /** Lý do ngắn, tiếng Việt. */
  reason: string;
  votes: FitJudgeLevel[];
}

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
  skillId: SkillRef;
  priority: 'High' | 'Medium' | 'Low';
  gapScore: number;
  resourceIds: string[];
}

// CV tailoring (backend: services/fit/GapClassifier.ts, CvTailoringService.ts).
export type GapActionType = 'SURFACE' | 'RENAME' | 'QUANTIFY' | 'CONFIRM' | 'LEARN';
export type RewriteActionType = 'SURFACE' | 'RENAME' | 'QUANTIFY';
export type ConfirmationAnswer = 'HAVE' | 'NOT_HAVE';

export interface IGapLocation {
  kind: 'EXPERIENCE' | 'PROJECT' | 'SKILL_SECTION';
  index: number;
  title: string;
}

export interface IGapAction {
  requirementId: string;
  type: GapActionType;
  necessity: NecessityLevel;
  reasonCode: string;
  targetSkillId: SkillRef | null;
  matchedSkillId: SkillRef | null;
  locations: IGapLocation[];
  estimatedGain: number;
  projectedScore: number;
  projectedBand: FitBand;
  confirmation: ConfirmationAnswer | null;
}

export interface IRewriteSuggestionItem {
  original: string;
  suggested: string;
  rationale: string;
  placeholders: string[];
}

export interface IRewriteSuggestion {
  requirementId: string;
  actionType: RewriteActionType;
  mode: 'AI' | 'TEMPLATE';
  items: IRewriteSuggestionItem[];
  rejectedCount: number;
  createdAt: string;
}

export type RequirementChangeKind = 'IMPROVED' | 'REGRESSED' | 'UNCHANGED';

export interface AssessmentComparison {
  previousAssessmentId: string;
  previousComputedAt: string;
  scoreBefore: number;
  scoreAfter: number;
  scoreDelta: number;
  bandBefore: FitBand;
  bandAfter: FitBand;
  mustCoverageBefore: number;
  mustCoverageAfter: number;
  improvedCount: number;
  regressedCount: number;
  items: Array<{
    requirementId: string;
    label: string;
    before: { status: FitBreakdownStatus; matchStrength: number } | null;
    after: { status: FitBreakdownStatus; matchStrength: number } | null;
    change: RequirementChangeKind;
  }>;
}

export interface FitAssessment {
  _id: string;
  userId: string;
  candidateProfileId: string;
  jobProfileId: string;
  fitPolicyVersion: number;
  inputsHash: string;
  score: number;
  band: FitBand;
  mustCoverage: number;
  niceCoverage: number;
  seniorityDelta: number;
  hasBlocker: boolean;
  breakdown: IFitBreakdownItem[];
  extraStrengths: SkillRef[];
  cvFindings: ICvFinding[];
  learningPlan: ILearningPlanItem[];
  // Absent on assessments computed before FIT-v2.
  plusCoverage?: number | null;
  domainMatch?: number | null;
  gapActions?: IGapAction[];
  confirmations?: Array<{ requirementId: string; answer: ConfirmationAnswer; answeredAt: string }>;
  rewriteSuggestions?: IRewriteSuggestion[];
  previousAssessmentId?: string | null;
  // FITJ-3: không có trên báo cáo tính trước FIT-v3.0.
  requirementJudgments?: IRequirementJudgment[];
  judge?: IFitJudgeMeta | null;
  recommendedMode: InterviewPracticeMode;
  degradedInputs: boolean;
  acknowledgedAt: string | null;
  computedAt: string;
  engineVersion: string;
  createdAt: string;
  updatedAt: string;
}

export type FitPolicyStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface FitPolicy {
  _id: string;
  version: number;
  status: FitPolicyStatus;
  groupWeights: { must: number; nice: number; domain: number };
  necessityDefaultWeight: { MUST: number; NICE: number; PLUS: number };
  matchStrength: { EXACT: number; HIERARCHY: number; RELATED: number };
  recencyFactor: { withinYears1: number; withinYears3: number; older: number; unknown: number };
  evidenceFactor: { EXPLICIT: number; INFERRED: number };
  seniorityFactor: { atOrAbove: number; below1: number; below2OrMore: number };
  bands: { STRONG: number; MODERATE: number; STRETCH: number };
  blockerWeightThreshold: number;
  enabledCvRules: string[];
  /** Các trường dưới chỉ sửa qua API (FITJ-5); bản ghi cũ có thể chưa có. */
  plusBonusMax?: number;
  mustWeakestWeight?: number;
  blockerMode?: 'DOWNGRADE_BAND' | 'NONE';
  judgeLevelMatch?: { DU: number; MOT_PHAN: number; CHUYEN_DOI: number };
  createdBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// F-13 đợt 4: nhãn là KEY từ điển (messages/admin.ts, `admin.cvRule.<id>`), nơi hiển thị gọi t(rule.labelKey).
export const CV_RULE_CATALOG: Array<{ id: string; labelKey: MessageKey }> = [
  { id: 'CV-R01', labelKey: 'admin.cvRule.CV-R01' },
  { id: 'CV-R02', labelKey: 'admin.cvRule.CV-R02' },
  { id: 'CV-R03', labelKey: 'admin.cvRule.CV-R03' },
  { id: 'CV-R04', labelKey: 'admin.cvRule.CV-R04' },
  { id: 'CV-R05', labelKey: 'admin.cvRule.CV-R05' },
  { id: 'CV-R06', labelKey: 'admin.cvRule.CV-R06' },
  { id: 'CV-R07', labelKey: 'admin.cvRule.CV-R07' },
  { id: 'CV-R08', labelKey: 'admin.cvRule.CV-R08' },
  { id: 'CV-R09', labelKey: 'admin.cvRule.CV-R09' },
  { id: 'CV-R10', labelKey: 'admin.cvRule.CV-R10' },
  { id: 'CV-R11', labelKey: 'admin.cvRule.CV-R11' },
];


// F-13: nhan la KEY tu dien (messages/fit.ts), noi hien thi goi t(...). Doi ten *_KEY de tsc bat cho quen dich.
export const PRACTICE_MODE_LABEL_KEY: Record<InterviewPracticeMode, { title: MessageKey; description: MessageKey }> = {
  TARGET: { title: 'fit.mode.TARGET.title', description: 'fit.mode.TARGET.description' },
  CALIBRATED: { title: 'fit.mode.CALIBRATED.title', description: 'fit.mode.CALIBRATED.description' },
  GAP_FOCUSED: { title: 'fit.mode.GAP_FOCUSED.title', description: 'fit.mode.GAP_FOCUSED.description' },
};

export const FIT_BAND_LABEL_KEY: Record<FitBand, MessageKey> = {
  STRONG: 'fit.band.STRONG',
  MODERATE: 'fit.band.MODERATE',
  STRETCH: 'fit.band.STRETCH',
  MISMATCH: 'fit.band.MISMATCH',
};

// "CV theo JD" (backend: services/fit/TailoredCvService.ts).
export interface TailoredCvEntry {
  title: string;
  /** Company for an experience, role for a project. */
  subtitle: string;
  period: string;
  technologies: string[];
  bullets: string[];
}

export interface TailoredCvDraft {
  headline: string;
  summary: string;
  skills: string[];
  achievements: string[];
  experiences: TailoredCvEntry[];
  projects: TailoredCvEntry[];
  educations: string[];
  certifications: string[];
  languages: string[];
  /** Câu đề xuất chưa duyệt (MATCH-6); server không tính điểm và không hỏi phỏng vấn các câu này. */
  pending?: PendingSuggestion[];
}

/** Một câu đề xuất đang chờ Giữ / Bỏ. `text` là nội dung hiện tại của gạch đầu dòng đó trong CV. */
export interface PendingSuggestion {
  requirementId: string;
  actionType: string;
  text: string;
  /** Câu gốc mà câu đề xuất đã thay chỗ (MATCH-2 bước 4); Bỏ thì trả câu này lại. Không có = câu thêm mới. */
  replaces?: string;
}

export type TailoredCvSectionKind = 'EXPERIENCE' | 'PROJECT';

export interface TailoredCvInsert {
  requirementId: string;
  requirementLabel: string;
  actionType: 'SURFACE' | 'RENAME' | 'QUANTIFY' | 'CONFIRM';
  necessity: NecessityLevel;
  skillName: string | null;
  text: string;
  placeholders: string[];
  target: { kind: TailoredCvSectionKind; index: number } | null;
  /** MATCH-2 bước 4: câu có sẵn trong mục mà câu này viết lại ("Áp dụng" thay đúng câu đó); null = thêm câu mới. */
  replaces?: string | null;
  estimatedGain: number;
}

/** Kết quả "Gợi ý sửa tất cả" (POST /fit-assessments/:id/rewrite-suggestions/all). */
export interface RewriteAllSummary {
  requested: number;
  ai: number;
  template: number;
  rejected: number;
  /** `requirementId:actionType` của các câu vừa có câu AI mới. */
  aiKeys: string[];
}

export type RewriteAllItem = { requirementId: string; actionType: RewriteActionType };

export interface TailoredCvProjection {
  baseScore: number;
  baseBand: FitBand;
  score: number;
  band: FitBand;
  appliedRequirementIds: string[];
  /** Mốc nên đạt = ngưỡng mức STRONG của FitPolicy (MATCH-2). */
  targetScore: number;
}

export interface TailoredCvView {
  assessmentId: string;
  jobTitle: string;
  draft: TailoredCvDraft;
  isSaved: boolean;
  updatedAt: string | null;
  inserts: TailoredCvInsert[];
  projection: TailoredCvProjection;
}

export interface TailoredCvListItem {
  assessmentId: string;
  jobTitle: string;
  score: number;
  updatedAt: string;
}

/** Contact block of the exported CV — kept in the browser only, never sent to the server. */
export interface CvContactInfo {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  links: string;
}
