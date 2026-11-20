// Tác dụng: Bóc tách CandidateProfile/JobRequirementProfile: parse file (worker cô lập) →
//   ParseQualityGuard → CvSanitizer → AI extraction (hoặc LEXICAL fallback) → SkillNormalizer; cache
//   theo `sourceHash`.
import { injectable, inject } from 'tsyringe';
import { createHash } from 'node:crypto';
import { IAiProvider } from '../../domain/interview/types';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { ICandidateProfileRepository } from '../../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { ParseQualityGuard, REJECT_REASON_MESSAGES } from './ParseQualityGuard';
import { CvSanitizer } from './CvSanitizer';
import { SkillNormalizer } from '../taxonomy/SkillNormalizer';
import { extractCvSafely, extractJdSafely, EXTRACTION_PROMPT_VERSION } from '../ai/extraction-prompt';
import { logger } from '../../infrastructure/logging/logger';
import { minimizeText, INPUT_LIMITS } from '../ai/prompt-security';
import { AppError } from '../../utils/AppError';
import { ICandidateProfile } from '../../models/candidate-profile.model';
import { IJobRequirementProfile } from '../../models/job-requirement-profile.model';

export const EXTRACTOR_VERSION = EXTRACTION_PROMPT_VERSION;

export type SourceFormat = 'PDF' | 'DOCX' | 'PASTED';

export interface ExtractCandidateProfileParams {
  userId: string;
  label: string;
  rawText: string;
  sourceFormat: SourceFormat;
}

export interface ExtractJobRequirementProfileParams {
  userId: string;
  label: string;
  rawText: string;
  sourceFormat: SourceFormat;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

const MUST_KEYWORDS = /bat buoc|required|must have|can co|yeu cau|essential/i;
const NICE_KEYWORDS = /uu tien|nice to have|plus|la loi the|preferred|khuyen khich/i;
const YEARS_PATTERN = /(\d+)\s*(?:\+)?\s*(?:nam|years?|yrs?)/i;
// Splits a line on common CV/JD list delimiters so each candidate term can be matched
// independently by SkillNormalizer, e.g. "Skills: React, Node.js, MongoDB" -> 3 terms.
const SEGMENT_DELIMITERS = /[,;|•\/]|(?:\bva\b)|(?:\band\b)|[-–]\s|:/gi;

// A cached profile is reused only if it came from the current AI extractor; LEXICAL or older results
// are re-extracted so users get the full interview briefing once the AI path works again.
function isReusable(cached: { extractionMode: string; extractorVersion: string }): boolean {
  return cached.extractionMode === 'AI' && cached.extractorVersion === EXTRACTOR_VERSION;
}

function logFallback(kind: 'CV' | 'JD', error: unknown): void {
  const code = error instanceof AppError && error.code ? error.code : 'UNKNOWN';
  logger.warn('intake.extraction_fallback', { reasonCode: `${kind}_${code}`.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 60) });
}

function stripDiacriticsLower(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function splitIntoSkillSegments(text: string): string[] {
  return text
    .split(/\r?\n/)
    .flatMap((line) => line.split(SEGMENT_DELIMITERS))
    .map((segment) => segment.trim())
    .filter((segment) => segment.length >= 2 && segment.length <= 80);
}

@injectable()
export class DocumentExtractionService {
  private readonly parseQualityGuard = new ParseQualityGuard();
  private readonly cvSanitizer = new CvSanitizer();

  constructor(
    @inject('IAiProvider') private readonly aiProvider: IAiProvider,
    @inject('ISkillNodeRepository') private readonly skillNodeRepository: ISkillNodeRepository,
    @inject('ICandidateProfileRepository') private readonly candidateProfileRepository: ICandidateProfileRepository,
    @inject('IJobRequirementProfileRepository')
    private readonly jobRequirementProfileRepository: IJobRequirementProfileRepository,
    @inject(SkillNormalizer) private readonly skillNormalizer: SkillNormalizer
  ) {}

  async extractCandidateProfile(params: ExtractCandidateProfileParams): Promise<ICandidateProfile> {
    const guard = this.parseQualityGuard.evaluate(params.rawText);
    if (!guard.accepted) {
      throw new AppError(REJECT_REASON_MESSAGES[guard.rejectReason!], 422, guard.rejectReason!);
    }

    const { text } = this.cvSanitizer.sanitize(guard.text);
    const sourceHash = sha256(text);
    const hasPortfolioLink = /\[GITHUB_(REPO|PROFILE)\]|\[LINKEDIN\]/.test(text);

    const cached = await this.candidateProfileRepository.findByUserAndHash(params.userId, sourceHash);
    if (cached && isReusable(cached)) return cached;

    const skillNodes = await this.skillNodeRepository.findAllActive();
    const codeToId = new Map(skillNodes.map((n) => [n.code, (n._id as any).toString()]));
    const idToCode = new Map(skillNodes.map((n) => [(n._id as any).toString(), n.code]));
    const allowedCodes = skillNodes.map((n) => n.code);

    let extraction: Awaited<ReturnType<typeof extractCvSafely>>['data'];
    let extractionMode: 'AI' | 'LEXICAL';
    try {
      const result = await extractCvSafely(this.aiProvider, text, allowedCodes);
      extraction = result.data;
      extractionMode = 'AI';
    } catch (error) {
      logFallback('CV', error);
      // Keep the existing (possibly user-reviewed) profile rather than replacing it with another lexical pass.
      if (cached) return cached;
      extraction = await this.lexicalExtractCv(text, idToCode);
      extractionMode = 'LEXICAL';
    }

    const unmappedTerms = new Set(extraction.unmappedTerms);
    const skills = extraction.skills
      .map((skill) => {
        const skillId = codeToId.get(skill.skillCode);
        if (!skillId) {
          unmappedTerms.add(skill.skillCode);
          return null;
        }
        const strength = this.skillNormalizer.computeStrength({
          evidence: skill.evidence,
          mentions: skill.mentions,
          yearsUsed: skill.yearsUsed,
        });
        return {
          skillId,
          evidence: skill.evidence,
          source: skill.source,
          yearsUsed: skill.yearsUsed,
          lastUsedYear: skill.lastUsedYear,
          strength,
          mentions: skill.mentions,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    const mapSkillCodes = (codes: string[]): string[] =>
      codes.map((c) => codeToId.get(c)).filter((id): id is string => Boolean(id));

    const experiences = extraction.experiences.map((e) => ({
      title: e.title,
      company: '[REDACTED]',
      fromYear: e.fromYear,
      toYear: e.toYear,
      skillIds: mapSkillCodes(e.skillCodes),
      hasQuantifiedImpact: e.hasQuantifiedImpact,
    }));

    const years = experiences.flatMap((e) => [e.fromYear, e.toYear]).filter((y): y is number => y !== null);
    const totalYears = extraction.totalYears ?? (years.length > 0 ? Math.max(...years) - Math.min(...years) : null);

    const insights = extraction.interviewInsights;
    const profileData = {
      userId: params.userId as any,
      label: params.label,
      sourceHash,
      sourceFormat: params.sourceFormat,
      parseQuality: guard.quality,
      totalYears,
      hasPortfolioLink,
      seniorityGuess: null,
      targetRoleIds: [],
      skills: skills as any,
      experiences: experiences as any,
      projects: extraction.projects.map((p) => ({
        title: p.title,
        summary: p.summary,
        skillIds: mapSkillCodes(p.skillCodes),
        role: p.role,
      })) as any,
      educations: extraction.educations as any,
      certifications: extraction.certifications.map((c) => ({
        name: c.name,
        year: c.year,
        skillIds: mapSkillCodes(c.skillCodes),
      })) as any,
      cvQuality: { score: 100, findings: [] },
      unmappedTerms: Array.from(unmappedTerms),
      interviewInsights: insights,
      extractorVersion: EXTRACTOR_VERSION,
      extractionMode,
      rawTextTtlAt: null,
      status: 'ACTIVE',
    } as any;

    if (cached) {
      const updated = await this.candidateProfileRepository.update((cached._id as any).toString(), profileData);
      if (updated) return updated;
    }
    return this.candidateProfileRepository.create(profileData);
  }

  async extractJobRequirementProfile(params: ExtractJobRequirementProfileParams): Promise<IJobRequirementProfile> {
    const text = minimizeText(params.rawText).substring(0, INPUT_LIMITS.document);
    const sourceHash = sha256(text);

    const cached = await this.jobRequirementProfileRepository.findByUserAndHash(params.userId, sourceHash);
    if (cached && isReusable(cached)) return cached;

    const skillNodes = await this.skillNodeRepository.findAllActive();
    const codeToId = new Map(skillNodes.map((n) => [n.code, (n._id as any).toString()]));
    const idToCode = new Map(skillNodes.map((n) => [(n._id as any).toString(), n.code]));
    const allowedCodes = skillNodes.map((n) => n.code);

    let extraction: Awaited<ReturnType<typeof extractJdSafely>>['data'];
    let extractionMode: 'AI' | 'LEXICAL';
    try {
      const result = await extractJdSafely(this.aiProvider, text, allowedCodes);
      extraction = result.data;
      extractionMode = 'AI';
    } catch (error) {
      logFallback('JD', error);
      if (cached) return cached;
      extraction = await this.lexicalExtractJd(text, idToCode);
      extractionMode = 'LEXICAL';
    }

    const unmappedTerms = new Set(extraction.unmappedTerms);
    const requirements = extraction.requirements.map((r, index) => {
      const skillIds = r.skillCodes
        .map((code) => {
          const id = codeToId.get(code);
          if (!id) unmappedTerms.add(code);
          return id;
        })
        .filter((id): id is string => Boolean(id));

      const defaultWeight = r.necessity === 'MUST' ? 1.0 : r.necessity === 'NICE' ? 0.5 : 0.25;
      return {
        id: `REQ-${String(index + 1).padStart(2, '0')}`,
        rawLabel: r.rawLabel,
        skillIds,
        necessity: r.necessity,
        minYears: r.minYears,
        weight: defaultWeight,
        category: r.category,
      };
    });

    const quality = this.parseQualityGuard.evaluate(params.rawText).quality;

    const profileData = {
      userId: params.userId as any,
      label: params.label,
      sourceHash,
      sourceFormat: params.sourceFormat,
      parseQuality: quality,
      roleId: null,
      levelId: null,
      domain: extraction.domain,
      employmentType: extraction.employmentType,
      location: extraction.location,
      requirements: requirements as any,
      responsibilities: extraction.responsibilities,
      benefits: extraction.benefits,
      unmappedTerms: Array.from(unmappedTerms),
      interviewInsights: extraction.interviewInsights,
      extractorVersion: EXTRACTOR_VERSION,
      extractionMode,
      status: 'ACTIVE',
    } as any;

    if (cached) {
      const updated = await this.jobRequirementProfileRepository.update((cached._id as any).toString(), profileData);
      if (updated) return updated;
    }
    return this.jobRequirementProfileRepository.create(profileData);
  }

  private async lexicalExtractCv(text: string, idToCode: Map<string, string>) {
    const segments = splitIntoSkillSegments(text);
    const mentions = new Map<string, number>();

    for (const segment of segments) {
      const match = await this.skillNormalizer.match(segment);
      const code = match.skillId ? idToCode.get(match.skillId) : undefined;
      if (code && match.confidence >= 0.5) {
        mentions.set(code, (mentions.get(code) ?? 0) + 1);
      }
    }

    const skills = Array.from(mentions.entries()).map(([skillCode, count]) => ({
      skillCode,
      evidence: 'EXPLICIT' as const,
      source: 'SKILL_SECTION' as const,
      yearsUsed: null as number | null,
      lastUsedYear: null as number | null,
      mentions: count,
    }));

    return {
      totalYears: null as number | null,
      skills,
      experiences: [] as Array<{ title: string; fromYear: number | null; toYear: number | null; skillCodes: string[]; hasQuantifiedImpact: boolean }>,
      projects: [] as Array<{ title: string; summary: string; skillCodes: string[]; role: string | null }>,
      educations: [] as Array<{ degree: string | null; field: string | null; graduationYear: number | null }>,
      certifications: [] as Array<{ name: string; year: number | null; skillCodes: string[] }>,
      unmappedTerms: [] as string[],
      interviewInsights: null,
    };
  }

  private async lexicalExtractJd(text: string, idToCode: Map<string, string>) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const requirements: Array<{
      rawLabel: string;
      skillCodes: string[];
      necessity: 'MUST' | 'NICE' | 'PLUS';
      minYears: number | null;
      category: 'TECH' | 'EXPERIENCE' | 'EDUCATION' | 'SOFT' | 'LANGUAGE' | 'OTHER';
    }> = [];

    for (const line of lines) {
      const normalizedLine = stripDiacriticsLower(line);
      const segments = splitIntoSkillSegments(line);
      const skillCodes = new Set<string>();
      for (const segment of segments) {
        const match = await this.skillNormalizer.match(segment);
        const code = match.skillId ? idToCode.get(match.skillId) : undefined;
        if (code && match.confidence >= 0.5) skillCodes.add(code);
      }
      if (skillCodes.size === 0) continue;

      const necessity: 'MUST' | 'NICE' | 'PLUS' = MUST_KEYWORDS.test(normalizedLine)
        ? 'MUST'
        : NICE_KEYWORDS.test(normalizedLine)
          ? 'NICE'
          : 'NICE';
      const yearsMatch = line.match(YEARS_PATTERN);

      requirements.push({
        rawLabel: line.slice(0, 300),
        skillCodes: Array.from(skillCodes),
        necessity,
        minYears: yearsMatch ? Number(yearsMatch[1]) : null,
        category: 'TECH',
      });
    }

    return {
      domain: null as string | null,
      employmentType: null as string | null,
      location: null as string | null,
      requirements,
      responsibilities: [] as string[],
      benefits: [] as string[],
      unmappedTerms: [] as string[],
      interviewInsights: null,
    };
  }
}
