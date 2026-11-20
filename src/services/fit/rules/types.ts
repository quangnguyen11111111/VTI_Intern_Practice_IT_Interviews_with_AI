// Tác dụng: Kiểu dữ liệu cho luật lint.
export type FindingSeverity = 'HIGH' | 'MEDIUM' | 'LOW';

export interface CvLintFinding {
  ruleId: string;
  severity: FindingSeverity;
  message: string;
  suggestion: string;
  skillId?: string;
}

export interface CvLintSkill {
  skillId: string;
  label: string;
  inSkillsSection: boolean;
  inExperienceOrProject: boolean;
  yearsUsed: number | null;
}

export interface CvLintExperience {
  fromYear: number | null;
  toYear: number | null;
}

export interface CvLintInput {
  hasSkillsSection: boolean;
  skills: CvLintSkill[];
  bulletLines: string[];
  experiences: CvLintExperience[];
  hasGithubOrPortfolioLink: boolean;
  hasTextLayer: boolean;
  pageCount: number | null;
  totalYears: number | null;
  isDeveloperRole: boolean;
  asOfYear?: number;
}

export interface JdLintRequirement {
  skillId: string | null;
  label: string;
  necessity: 'MUST' | 'NICE' | 'PLUS';
  minYears: number | null;
}

export interface JdLintInput {
  requirements: JdLintRequirement[];
}

export type CvLintRule = (cv: CvLintInput, jd: JdLintInput | null) => CvLintFinding[];

export const SEVERITY_PENALTY: Record<FindingSeverity, number> = {
  HIGH: 15,
  MEDIUM: 8,
  LOW: 3,
};

export function hasQuantifiedMetric(line: string): boolean {
  return /\d+(?:[.,]\d+)?\s*(?:%|k\b|triệu|nghìn|users?|khách hàng|ms\b|giây|phút|giờ|ngày|x\d|lần)/i.test(line);
}

export function normalizeLabel(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
