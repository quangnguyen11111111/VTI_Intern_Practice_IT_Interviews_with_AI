// Tác dụng: Kiểu dùng chung cho luồng JD+CV → Fit, mirror model backend.
// Shared domain types for the P1 "JD + CV → độ phù hợp" flow.
// Mirrors backend models: CandidateProfile, JobRequirementProfile, FitAssessment, FitPolicy.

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

export const skillRefLabel = (ref: SkillRef | null | undefined, fallback = 'Kỹ năng'): string => {
  if (!ref) return fallback;
  if (typeof ref === 'string') return fallback;
  return ref.name.vi || ref.name.en || fallback;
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
  createdBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const CV_RULE_CATALOG: Array<{ id: string; label: string }> = [
  { id: 'CV-R01', label: 'Thiếu mục Kỹ năng kỹ thuật rõ ràng' },
  { id: 'CV-R02', label: 'Ghi kỹ năng nhưng không có bằng chứng đã dùng' },
  { id: 'CV-R03', label: 'Dưới 30% gạch đầu dòng có số liệu định lượng' },
  { id: 'CV-R04', label: 'Kỹ năng MUST đã làm thật nhưng không ghi ở mục Kỹ năng' },
  { id: 'CV-R05', label: 'Tên kỹ năng trong CV lệch với JD' },
  { id: 'CV-R06', label: 'Có khoảng trống thời gian chưa giải thích' },
  { id: 'CV-R07', label: 'Vị trí lập trình viên nhưng thiếu link GitHub/portfolio' },
  { id: 'CV-R08', label: 'File không có text layer (CV dạng ảnh scan)' },
  { id: 'CV-R09', label: 'JD yêu cầu số năm kinh nghiệm nhưng CV chưa nêu' },
  { id: 'CV-R10', label: 'CV quá dài so với số năm kinh nghiệm' },
  { id: 'CV-R11', label: 'Thiếu hơn 60% yêu cầu bắt buộc (MUST-have) của JD' },
];

export const PRACTICE_MODE_LABEL: Record<InterviewPracticeMode, { title: string; description: string }> = {
  TARGET: {
    title: 'Đúng JD',
    description: 'Câu hỏi bám sát yêu cầu của JD bạn vừa nộp — phù hợp khi độ phù hợp đã tốt.',
  },
  CALIBRATED: {
    title: 'Đúng trình độ hiện tại',
    description: 'Câu hỏi hiệu chỉnh về đúng trình độ hiện tại của bạn — phù hợp khi JD có vẻ cao hơn năng lực hiện tại.',
  },
  GAP_FOCUSED: {
    title: 'Tập trung phần còn thiếu',
    description: 'Câu hỏi xoáy vào đúng những phần bạn đang thiếu so với JD, để luyện bù nhanh nhất.',
  },
};

export const FIT_BAND_LABEL: Record<FitBand, { title: string }> = {
  STRONG: { title: 'Rất phù hợp' },
  MODERATE: { title: 'Khá phù hợp' },
  STRETCH: { title: 'Cần cố gắng thêm' },
  MISMATCH: { title: 'Chưa phù hợp' },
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
  estimatedGain: number;
}

export interface TailoredCvProjection {
  baseScore: number;
  baseBand: FitBand;
  score: number;
  band: FitBand;
  appliedRequirementIds: string[];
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
