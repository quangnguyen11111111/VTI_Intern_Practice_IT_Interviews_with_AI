// Tác dụng: Đối chiếu bằng chứng cho yêu cầu không ánh xạ được SkillNode (ngôn ngữ, học vấn, kinh
//   nghiệm, domain).
// Deterministic evidence checks for JD requirements that have no mapped SkillNode (language, education,
// overall experience, soft skills, tech terms outside the taxonomy) and for the domain match. Pure
// functions only, like FitEngine: the result feeds FitEngineRequirement.presetMatch / domainMatch.

export type RequirementCategory = 'TECH' | 'EXPERIENCE' | 'EDUCATION' | 'SOFT' | 'LANGUAGE' | 'OTHER';

export interface NonSkillRequirement {
  rawLabel: string;
  category: RequirementCategory | undefined;
  minYears: number | null;
}

export interface CvNonSkillEvidence {
  /** True when the CV came from the AI extractor, so an absent language/education really is absent. */
  aiExtracted: boolean;
  totalYears: number | null;
  languages: { language: string; level: string | null }[];
  educations: { degree: string | null; field: string | null }[];
  certificationNames: string[];
  /** Free-text tech terms: unmappedTerms, interviewInsights.techStack, project technologies. */
  freeTextTerms: string[];
}

export interface PresetMatch {
  presetMatch: number | null;
  presetReasonCode: string;
}

// Credit for a tech term found only as free text (not mapped to the taxonomy): enough to show it
// exists, not enough to count as fully MET, since there is no years/recency/evidence signal behind it.
export const TEXT_MATCH_STRENGTH = 0.6;
const LANGUAGE_WITHOUT_LEVEL = 0.8;
const DEGREE_IN_OTHER_FIELD = 0.5;

export function normalizeTerm(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, ' ')
    .trim();
}

// Whole-word containment on normalized text, so "java" never matches inside "javascript".
export function containsTerm(haystack: string, needle: string): boolean {
  const h = normalizeTerm(haystack);
  const n = normalizeTerm(needle);
  if (n.length < 2 || !h) return false;
  if (` ${h} `.includes(` ${n} `)) return true;
  // "e-commerce" vs "ecommerce": compare with separators removed, still anchored on whole words
  // (runs of up to 3 adjacent haystack words joined together).
  const compactNeedle = n.replace(/ /g, '');
  if (compactNeedle.length < 4) return false;
  const words = h.split(' ');
  for (let i = 0; i < words.length; i++) {
    let joined = '';
    for (let j = i; j < Math.min(words.length, i + 3); j++) {
      joined += words[j];
      if (joined === compactNeedle) return true;
    }
  }
  return false;
}

const LANGUAGE_KEYWORDS: Record<string, string[]> = {
  ENGLISH: ['tieng anh', 'english', 'toeic', 'ielts', 'toefl'],
  JAPANESE: ['tieng nhat', 'japanese', 'jlpt', 'nihongo'],
  KOREAN: ['tieng han', 'korean', 'topik'],
  CHINESE: ['tieng trung', 'chinese', 'hsk', 'mandarin'],
  FRENCH: ['tieng phap', 'french', 'delf'],
  GERMAN: ['tieng duc', 'german'],
};

const IT_FIELD_KEYWORDS = [
  'cntt',
  'cong nghe thong tin',
  'information technology',
  'computer science',
  'khoa hoc may tinh',
  'khmt',
  'ky thuat phan mem',
  'software engineering',
  'he thong thong tin',
  'information systems',
  'dien tu vien thong',
  'toan tin',
  'it',
];

const YEARS_IN_LABEL = /(\d{1,2})\s*\+?\s*(?:nam|years?|yrs?)\b/;

function languagesIn(text: string): string[] {
  return Object.entries(LANGUAGE_KEYWORDS)
    .filter(([, keywords]) => keywords.some((k) => containsTerm(text, k)))
    .map(([code]) => code);
}

function matchExperience(req: NonSkillRequirement, cv: CvNonSkillEvidence, minYearsOverall: number | null): PresetMatch {
  const labelYears = YEARS_IN_LABEL.exec(normalizeTerm(req.rawLabel));
  const minYears = req.minYears ?? (labelYears ? Number(labelYears[1]) : null) ?? minYearsOverall;
  if (minYears === null || minYears <= 0) return { presetMatch: null, presetReasonCode: 'UNVERIFIABLE' };
  if (cv.totalYears === null) return { presetMatch: null, presetReasonCode: 'YEARS_UNKNOWN' };
  const m = Math.min(1, cv.totalYears / minYears);
  return { presetMatch: m, presetReasonCode: m >= 1 ? 'MATCHED' : 'YEARS_SHORT' };
}

function matchLanguage(req: NonSkillRequirement, cv: CvNonSkillEvidence): PresetMatch {
  const wanted = languagesIn(req.rawLabel);
  if (wanted.length === 0) return { presetMatch: null, presetReasonCode: 'UNVERIFIABLE' };

  for (const entry of cv.languages) {
    if (languagesIn(`${entry.language} ${entry.level ?? ''}`).some((code) => wanted.includes(code))) {
      return { presetMatch: entry.level ? 1 : LANGUAGE_WITHOUT_LEVEL, presetReasonCode: 'MATCHED' };
    }
  }
  if (cv.certificationNames.some((name) => languagesIn(name).some((code) => wanted.includes(code)))) {
    return { presetMatch: 1, presetReasonCode: 'MATCHED' };
  }
  return cv.aiExtracted
    ? { presetMatch: 0, presetReasonCode: 'NOT_FOUND' }
    : { presetMatch: null, presetReasonCode: 'UNVERIFIABLE' };
}

function matchEducation(req: NonSkillRequirement, cv: CvNonSkillEvidence): PresetMatch {
  if (cv.educations.length === 0) {
    return cv.aiExtracted
      ? { presetMatch: 0, presetReasonCode: 'NOT_FOUND' }
      : { presetMatch: null, presetReasonCode: 'UNVERIFIABLE' };
  }
  const wantsItField = IT_FIELD_KEYWORDS.some((k) => containsTerm(req.rawLabel, k));
  if (!wantsItField) return { presetMatch: 1, presetReasonCode: 'MATCHED' };

  const hasItField = cv.educations.some((e) =>
    IT_FIELD_KEYWORDS.some((k) => containsTerm(`${e.degree ?? ''} ${e.field ?? ''}`, k))
  );
  return hasItField
    ? { presetMatch: 1, presetReasonCode: 'MATCHED' }
    : { presetMatch: DEGREE_IN_OTHER_FIELD, presetReasonCode: 'RELATED_ONLY' };
}

function matchFreeText(req: NonSkillRequirement, cv: CvNonSkillEvidence): PresetMatch {
  const found = cv.freeTextTerms.some((term) => containsTerm(req.rawLabel, term));
  return found
    ? { presetMatch: TEXT_MATCH_STRENGTH, presetReasonCode: 'TEXT_MATCH_ONLY' }
    : { presetMatch: null, presetReasonCode: 'UNMAPPED_SKILL' };
}

/** Match for a requirement whose skillIds is empty. Never guesses: no evidence path → null (UNVERIFIABLE). */
export function matchNonSkillRequirement(
  req: NonSkillRequirement,
  cv: CvNonSkillEvidence,
  minYearsOverall: number | null
): PresetMatch {
  switch (req.category ?? 'TECH') {
    case 'EXPERIENCE':
      return matchExperience(req, cv, minYearsOverall);
    case 'LANGUAGE':
      return matchLanguage(req, cv);
    case 'EDUCATION':
      return matchEducation(req, cv);
    case 'SOFT':
      return { presetMatch: null, presetReasonCode: 'UNVERIFIABLE_SOFT' };
    case 'TECH':
    case 'OTHER':
    default:
      return matchFreeText(req, cv);
  }
}

// Industry groups so "fintech" in a JD matches "ngân hàng" / "payment" in a CV. Kept small and
// explicit on purpose: an unknown pair falls back to plain term containment, never a fuzzy guess.
const DOMAIN_GROUPS: Record<string, string[]> = {
  FINANCE: ['fintech', 'finance', 'tai chinh', 'banking', 'bank', 'ngan hang', 'payment', 'thanh toan', 'chung khoan', 'securities', 'vi dien tu', 'e wallet'],
  INSURANCE: ['insurance', 'bao hiem', 'insurtech'],
  ECOMMERCE: ['ecommerce', 'e commerce', 'thuong mai dien tu', 'retail', 'ban le', 'marketplace'],
  HEALTHCARE: ['healthcare', 'health', 'y te', 'medical', 'healthtech', 'benh vien', 'hospital'],
  EDUCATION: ['education', 'edtech', 'giao duc', 'e learning', 'elearning'],
  LOGISTICS: ['logistics', 'van tai', 'van chuyen', 'supply chain', 'chuoi cung ung', 'giao hang', 'delivery'],
  GAMING: ['game', 'gaming'],
  TELECOM: ['telecom', 'vien thong', 'telecommunication'],
  REAL_ESTATE: ['real estate', 'bat dong san', 'proptech'],
  TRAVEL: ['travel', 'du lich', 'booking', 'hospitality', 'khach san'],
  MANUFACTURING: ['manufacturing', 'san xuat', 'factory', 'iot', 'nha may'],
  MEDIA: ['media', 'truyen thong', 'advertising', 'quang cao', 'adtech'],
};

function domainGroupsOf(term: string): Set<string> {
  const groups = new Set<string>();
  for (const [group, keywords] of Object.entries(DOMAIN_GROUPS)) {
    if (keywords.some((k) => containsTerm(term, k))) groups.add(group);
  }
  return groups;
}

/**
 * 1 = the CV names a business domain the JD asks for, 0 = the CV lists domains but none match,
 * 0.5 = the CV says nothing about its domains (unknown), null = the JD has no domain (neutral).
 */
export function computeDomainMatch(jdDomainTerms: string[], cvDomainTerms: string[]): number | null {
  const jd = jdDomainTerms.map((t) => t.trim()).filter((t) => normalizeTerm(t).length >= 2);
  if (jd.length === 0) return null;
  const cv = cvDomainTerms.map((t) => t.trim()).filter((t) => normalizeTerm(t).length >= 2);
  if (cv.length === 0) return 0.5;
  const cvGroups = new Set(cv.flatMap((c) => [...domainGroupsOf(c)]));
  const matched = jd.some(
    (j) =>
      cv.some((c) => containsTerm(j, c) || containsTerm(c, j)) ||
      [...domainGroupsOf(j)].some((group) => cvGroups.has(group))
  );
  return matched ? 1 : 0;
}
