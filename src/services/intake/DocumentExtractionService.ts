// Tác dụng: Bóc tách CandidateProfile/JobRequirementProfile: parse file (worker cô lập) →
//   ParseQualityGuard (CV và JD) → CvSanitizer → AI extraction (hoặc LEXICAL fallback) → kiểm loại tài
//   liệu AI khai + nội dung tối thiểu → SkillNormalizer; cache theo `sourceHash`.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: controllers/intake.controller.ts (tải JD/CV).
 * extractCandidateProfile (extractJobRequirementProfile làm tương tự cho JD):
 *   1. ParseQualityGuard.evaluate: chặn file xấu / sai loại TRƯỚC khi gọi AI (0 token) → 422 kèm mã lý do.
 *   2. CvSanitizer: che email/SĐT, làm sạch chữ. sourceHash = sha256(chữ đã làm sạch).
 *   3. Cache: cùng user + cùng sourceHash, bản cũ do AI bóc tách với đúng EXTRACTOR_VERSION → trả bản cũ, không gọi AI.
 *      Bản cũ có thể đã được người dùng sửa ở bước xác nhận (`editHash` khác null): trả nguyên bản đã sửa.
 *      Sửa hồ sơ không đổi sourceHash (P6-14), nên tải lại đúng tài liệu vẫn trúng cache.
 *      (Bản cũ do LEXICAL tạo thì thử AI lại; AI vẫn lỗi thì giữ bản cũ đó vì có thể người dùng đã sửa tay.)
 *   4. extractCvSafely (AI). AI lỗi → lexicalExtractCv (dò tên kỹ năng bằng SkillNormalizer, 0 token).
 *   5. Kiểm tra sau trích xuất: AI khai sai documentType → 422; không có nội dung → CV_NO_CONTENT.
 *   6. Đổi mã kỹ năng → skillId. (F-17.2) Mã lạ và tên AI để ở unmappedTerms được thử khớp đúng alias
 *      trước (resolveSkillTerms; "Kafka" → MESSAGE_QUEUE), CV thêm kỹ năng đó theo mục chứa nó (skillsFromUnmappedTerms);
 *      còn lại mới gom vào unmappedTerms (job 24h đề xuất kỹ năng mới). (FITYEARS-1) Số năm dùng / năm dùng gần nhất /
 *      tổng số năm tính từ mốc năm các mục kinh nghiệm (skill-usage.ts, 0 token), rồi mới tính strength.
 *   7. (H3) Nhánh AI: hậu kiểm từng kỹ năng có thật trong chữ CV không (skill-text-verification.ts, 0 token);
 *      không thấy → textVerified false, hạ bằng chứng trước khi vào Fit.
 *   (TOKEN-1) Mỗi lần bóc tách ghi log `intake.extracted`: loại (CV/JD), chế độ (AI / LEXICAL / CACHE), số token AI,
 *      thời gian. Chỉ số đo, không có chữ CV/JD; dùng cho đo token và độ trễ (P6-14, P6-16).
 * → Đọc tiếp: services/ai/extraction-prompt.ts (prompt + schema zod), services/fit/FitAssessmentService.ts (bước sau).
 */
import { injectable, inject } from 'tsyringe';
import { createHash } from 'node:crypto';
import { AiUsageMetadata, IAiProvider } from '../../domain/interview/types';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { ICandidateProfileRepository } from '../../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { ParseQualityGuard, rejectionError } from './ParseQualityGuard';
import { CvSanitizer } from './CvSanitizer';
import { SkillNormalizer } from '../taxonomy/SkillNormalizer';
import { extractCvSafely, extractJdSafely, EXTRACTION_PROMPT_VERSION } from '../ai/extraction-prompt';
import { logger } from '../../infrastructure/logging/logger';
import { minimizeText, INPUT_LIMITS } from '../ai/prompt-security';
import { AppError } from '../../utils/AppError';
import { ICandidateProfile } from '../../models/candidate-profile.model';
import { IJobRequirementProfile } from '../../models/job-requirement-profile.model';
import { supportedSkillIds, verifySkillsAgainstText } from './skill-text-verification';
import { CvSectionKind, EVIDENCE_SECTIONS, lexicalSkillSource, splitCvBySection } from './cv-sections';
import { deriveSkillYears, deriveTotalYears, isUsedInWork } from './skill-usage';

// Phien ban bo boc tach = phien ban prompt + phien ban hau kiem (H3). Doi mot trong hai thi cache CV cu (AI) duoc
// boc tach lai lan tai sau, de ho so cu cung duoc hau kiem.
export const SKILL_VERIFICATION_VERSION = 'SV1';
// F-17.2: phien ban buoc doi ten / ma AI tra ve sang skillId (khop alias cho ma la va unmappedTerms). Tang khi doi luat.
export const SKILL_MAPPING_VERSION = 'SM2';
// FITYEARS-1: phien ban buoc tinh so nam / nam dung gan nhat / strength tu cac muc kinh nghiem (skill-usage.ts).
export const SKILL_USAGE_VERSION = 'SU1';
export const EXTRACTOR_VERSION = `${EXTRACTION_PROMPT_VERSION}+${SKILL_VERIFICATION_VERSION}+${SKILL_MAPPING_VERSION}+${SKILL_USAGE_VERSION}`;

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

// TOKEN-1: token bóc tách trước đây bị bỏ (audit không ai đọc) nên báo cáo token không tính được bước này.
// CACHE / LEXICAL ghi 0 token; lần AI lỗi rồi rơi về LEXICAL thì token của lần lỗi không biết được (provider không trả).
function logExtraction(kind: 'CV' | 'JD', mode: 'AI' | 'LEXICAL' | 'CACHE', startedAt: number, usage?: AiUsageMetadata): void {
  logger.info('intake.extracted', {
    extractionKind: kind,
    extractionMode: mode,
    promptVersion: EXTRACTION_PROMPT_VERSION,
    promptTokens: usage?.promptTokenCount ?? 0,
    candidatesTokens: usage?.candidatesTokenCount ?? 0,
    totalTokens: usage?.totalTokenCount ?? 0,
    durationMs: Date.now() - startedAt,
  });
}

function logFallback(kind: 'CV' | 'JD', error: unknown): void {
  const code = error instanceof AppError && error.code ? error.code : 'UNKNOWN';
  logger.warn('intake.extraction_fallback', { reasonCode: `${kind}_${code}`.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 60) });
}

// AI tự khai loại tài liệu (EXTRACT-v4). Không có trường này (LEXICAL / bản trả lời cũ) thì bỏ qua.
function assertExpectedDocumentType(expected: 'CV' | 'JD', extraction: { documentType?: 'CV' | 'JD' | 'OTHER' }): void {
  const detected = extraction.documentType;
  if (!detected || detected === expected) return;
  if (expected === 'CV') throw rejectionError(detected === 'JD' ? 'CV_LOOKS_LIKE_JD' : 'CV_NOT_A_CV');
  throw rejectionError(detected === 'CV' ? 'JD_LOOKS_LIKE_CV' : 'JD_NOT_A_JD');
}

function hasCvContent(extraction: {
  skills: unknown[];
  experiences: unknown[];
  projects: unknown[];
  educations: unknown[];
  certifications: unknown[];
}): boolean {
  return (
    extraction.skills.length +
      extraction.experiences.length +
      extraction.projects.length +
      extraction.educations.length +
      extraction.certifications.length >
    0
  );
}

function stripDiacriticsLower(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// F-17.1: tiêu đề mục của JD. Xét NICE trước ("Yêu cầu ưu tiên" là NICE dù có chữ "yêu cầu").
const HEADING_NICE = /uu tien|nice to have|good to have|preferred|bonus|diem cong|loi the|khuyen khich|\bplus\b/;
const HEADING_MUST = /bat buoc|yeu cau|requirements?|required|qualifications?|must have|can co|essential/;
const BULLET_PREFIX = /^\s*(?:[-–•*+▪●]|\d+[.)])\s*/;

/**
 * Dòng KHÔNG chứa kỹ năng có phải tiêu đề mục JD không. 'MUST' / 'NICE': mở mục mới với mức đó; null: tiêu đề mục
 * khác ("Mô tả công việc:", "Quyền lợi:") → các dòng sau không thừa hưởng mức nào; undefined: không phải tiêu đề
 * (câu thường, gạch đầu dòng) → giữ nguyên mục đang mở. Gạch đầu dòng không bao giờ là tiêu đề, để
 * "- Phân tích yêu cầu…" trong phần mô tả công việc không mở mục bắt buộc.
 */
export function jdHeadingNecessity(line: string): 'MUST' | 'NICE' | null | undefined {
  if (BULLET_PREFIX.test(line)) return undefined;
  const trimmed = line.trim();
  const endsWithColon = /[:：]$/.test(trimmed);
  const text = stripDiacriticsLower(trimmed.replace(/[:：]$/, '')).trim();
  if (text.length === 0 || text.length > 60) return undefined;
  if (!endsWithColon && /[.!?]$/.test(text)) return undefined;
  // Chỉ coi là tiêu đề khi kết thúc bằng ":" hoặc ngắn như một tiêu đề (không phải câu "Công ty: ..." có nội dung sau dấu ":").
  if (!endsWithColon && (text.includes(':') || text.length > 30)) return undefined;
  if (HEADING_NICE.test(text)) return 'NICE';
  if (HEADING_MUST.test(text)) return 'MUST';
  // Dòng ngắn không có ":" và không có từ khoá ("Tối thiểu 2 năm kinh nghiệm") nằm trong mục: không đóng mục.
  return endsWithColon ? null : undefined;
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
    const startedAt = Date.now();
    const guard = this.parseQualityGuard.evaluate(params.rawText, 'CV', { pasted: params.sourceFormat === 'PASTED' });
    if (!guard.accepted) throw rejectionError(guard.rejectReason!);

    const { text } = this.cvSanitizer.sanitize(guard.text);
    const sourceHash = sha256(text);
    const hasPortfolioLink = /\[GITHUB_(REPO|PROFILE)\]|\[LINKEDIN\]/.test(text);

    const cached = await this.candidateProfileRepository.findByUserAndHash(params.userId, sourceHash);
    if (cached && isReusable(cached)) {
      logExtraction('CV', 'CACHE', startedAt);
      return cached;
    }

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
      logExtraction('CV', 'AI', startedAt, result.audit);
    } catch (error) {
      logFallback('CV', error);
      // Keep the existing (possibly user-reviewed) profile rather than replacing it with another lexical pass.
      if (cached) {
        logExtraction('CV', 'CACHE', startedAt);
        return cached;
      }
      extraction = await this.lexicalExtractCv(text, idToCode);
      extractionMode = 'LEXICAL';
      logExtraction('CV', 'LEXICAL', startedAt);
    }
    // Kiểm tra nằm NGOÀI try/catch ở trên: lỗi "sai loại tài liệu" không được rơi xuống LEXICAL fallback.
    assertExpectedDocumentType('CV', extraction);
    if (!hasCvContent(extraction)) throw rejectionError('CV_NO_CONTENT');

    const unmappedTerms = new Set(extraction.unmappedTerms);
    // F-17.2: AI chỉ thấy MÃ kỹ năng, không thấy alias, nên "Kafka" (alias của MESSAGE_QUEUE) bị AI để ở unmappedTerms
    // hoặc ghi thành mã lạ. Thử khớp đúng alias trước khi coi là kỹ năng mới.
    const resolved = await this.resolveSkillTerms(
      [
        ...extraction.skills.map((s) => s.skillCode),
        ...extraction.unmappedTerms,
        ...[...extraction.experiences, ...extraction.projects, ...extraction.certifications].flatMap((x) => x.skillCodes),
      ],
      codeToId
    );
    const idFor = (code: string): string | undefined => codeToId.get(code) ?? resolved.get(code);
    const mapSkillCodes = (codes: string[]): string[] =>
      Array.from(new Set(codes.map(idFor).filter((id): id is string => Boolean(id))));

    // FITYEARS-1: map kinh nghiệm / dự án TRƯỚC kỹ năng, vì số năm và strength của kỹ năng tính từ chúng.
    const experiences = extraction.experiences.map((e) => ({
      title: e.title,
      company: '[REDACTED]',
      fromYear: e.fromYear,
      toYear: e.toYear,
      skillIds: mapSkillCodes(e.skillCodes),
      hasQuantifiedImpact: e.hasQuantifiedImpact,
      bullets: e.bullets,
    }));
    const projects = extraction.projects.map((p) => ({
      title: p.title,
      summary: p.summary,
      skillIds: mapSkillCodes(p.skillCodes),
      role: p.role,
    }));

    const seenSkillIds = new Set<string>();
    const mappedSkills = extraction.skills
      .map((skill) => {
        const skillId = idFor(skill.skillCode);
        if (!skillId) {
          unmappedTerms.add(skill.skillCode);
          return null;
        }
        // Hai mục AI trả về cùng trỏ một kỹ năng (vd "KAFKA" và "MESSAGE_QUEUE"): giữ mục đầu.
        if (seenSkillIds.has(skillId)) return null;
        seenSkillIds.add(skillId);
        return {
          skillId,
          evidence: skill.evidence,
          source: skill.source,
          yearsUsed: skill.yearsUsed,
          lastUsedYear: skill.lastUsedYear,
          mentions: skill.mentions,
          // F-05: chỉ bản LEXICAL điền (AI không trả trường này → null, Fit dựa vào source + experiences/projects).
          listedInSkillsSection: (skill as { listedInSkillsSection?: boolean }).listedInSkillsSection ?? null,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    if (extractionMode === 'AI') {
      mappedSkills.push(
        ...(await this.skillsFromUnmappedTerms(text, extraction.unmappedTerms, resolved, seenSkillIds, unmappedTerms))
      );
    }

    // FITYEARS-1: số năm dùng / năm dùng gần nhất lấy từ mốc năm các mục kinh nghiệm (toYear null = năm nay), số AI
    // tự đoán chỉ dùng khi kỹ năng không nằm trong mục kinh nghiệm nào có năm. strength tính sau cùng, theo §8.2.
    const currentYear = new Date().getFullYear();
    const derivedYears = deriveSkillYears(experiences, currentYear);
    const workSkillIds = new Set([...experiences, ...projects].flatMap((x) => x.skillIds));
    const skills = mappedSkills.map((skill) => {
      const derived = derivedYears.get(skill.skillId);
      const yearsUsed = derived?.yearsUsed ?? skill.yearsUsed;
      const lastUsedYear = derived?.lastUsedYear ?? skill.lastUsedYear;
      const strength = this.skillNormalizer.computeStrength({
        usedInWork: isUsedInWork(skill, workSkillIds),
        mentions: skill.mentions,
        yearsUsed,
      });
      return { ...skill, yearsUsed, lastUsedYear, strength };
    });

    // H3: AI co the gan ky nang khong co trong CV. Nhanh LEXICAL do thang tu chu CV nen luon co that.
    const checkedSkills =
      extractionMode === 'AI'
        ? verifySkillsAgainstText(
            skills,
            supportedSkillIds(
              await this.skillNormalizer.findAllExact(text),
              new Map(skillNodes.map((n) => [(n._id as any).toString(), n.parentId ? n.parentId.toString() : null]))
            )
          )
        : skills.map((skill) => ({ ...skill, textVerified: true }));

    // FITYEARS-1: tổng số năm tính từ mốc năm kinh nghiệm (hợp các khoảng, toYear null = năm nay); không có mốc
    // năm nào thì mới dùng số AI. Trước đây AI đoán trước, và vì không biết năm nay nên "06/2023 - nay" thành 1 năm.
    const totalYears = deriveTotalYears(experiences, currentYear) ?? extraction.totalYears;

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
      skills: checkedSkills as any,
      experiences: experiences as any,
      projects: projects as any,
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
      // Bóc tách lại đè lên bản cũ (kể cả bản đã sửa) → bỏ dấu chỉnh sửa, khoá Fit quay về sourceHash.
      editHash: null,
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
    const startedAt = Date.now();
    const guard = this.parseQualityGuard.evaluate(params.rawText, 'JD', { pasted: params.sourceFormat === 'PASTED' });
    if (!guard.accepted) throw rejectionError(guard.rejectReason!);

    const text = minimizeText(params.rawText).substring(0, INPUT_LIMITS.document);
    const sourceHash = sha256(text);

    const cached = await this.jobRequirementProfileRepository.findByUserAndHash(params.userId, sourceHash);
    if (cached && isReusable(cached)) {
      logExtraction('JD', 'CACHE', startedAt);
      return cached;
    }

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
      logExtraction('JD', 'AI', startedAt, result.audit);
    } catch (error) {
      logFallback('JD', error);
      if (cached) {
        logExtraction('JD', 'CACHE', startedAt);
        return cached;
      }
      extraction = await this.lexicalExtractJd(text, idToCode);
      extractionMode = 'LEXICAL';
      logExtraction('JD', 'LEXICAL', startedAt);
    }
    assertExpectedDocumentType('JD', extraction);
    if (extraction.requirements.length === 0) throw rejectionError('JD_NO_REQUIREMENTS');

    const unmappedTerms = new Set(extraction.unmappedTerms);
    // F-17.2: như bên CV, mã lạ / tên AI để ở unmappedTerms được thử khớp đúng alias trước.
    const resolved = await this.resolveSkillTerms(
      [...extraction.requirements.flatMap((r) => r.skillCodes), ...extraction.unmappedTerms],
      codeToId
    );
    const requirements = extraction.requirements.map((r, index) => {
      const skillIds = Array.from(
        new Set(
          r.skillCodes
            .map((code) => {
              const id = codeToId.get(code) ?? resolved.get(code);
              if (!id) unmappedTerms.add(code);
              return id;
            })
            .filter((id): id is string => Boolean(id))
        )
      );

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

    // F-17.2: tên ở unmappedTerms khớp alias → gắn vào yêu cầu có nhắc tên đó ("Kinh nghiệm Kafka" mà AI để trống mã).
    // Không có yêu cầu nào nhắc thì chỉ bỏ khỏi unmappedTerms (đã có trong cây kỹ năng, không cần đề xuất node mới).
    for (const term of extraction.unmappedTerms) {
      const id = resolved.get(term);
      if (!id) continue;
      unmappedTerms.delete(term);
      for (const requirement of requirements) {
        if (requirement.skillIds.includes(id)) continue;
        if ((await this.skillNormalizer.findAllExact(requirement.rawLabel)).includes(id)) requirement.skillIds.push(id);
      }
    }

    const quality = guard.quality;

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
      // Bóc tách lại đè lên bản cũ (kể cả bản đã sửa) → bỏ dấu chỉnh sửa, khoá Fit quay về sourceHash.
      editHash: null,
      extractionMode,
      status: 'ACTIVE',
    } as any;

    if (cached) {
      const updated = await this.jobRequirementProfileRepository.update((cached._id as any).toString(), profileData);
      if (updated) return updated;
    }
    return this.jobRequirementProfileRepository.create(profileData);
  }

  /**
   * F-17.2: mã / tên kỹ năng AI trả mà KHÔNG trùng mã trong cây → thử khớp đúng alias ("Kafka" → MESSAGE_QUEUE,
   * "RabbitMQ" → MESSAGE_QUEUE). Chỉ nhận khớp EXACT cả cụm, không n-gram / fuzzy, để "Retry" hay "Dead-letter queue"
   * không bị gán bừa. Trả map tên gốc → skillId cho các tên khớp được.
   */
  private async resolveSkillTerms(terms: string[], codeToId: Map<string, string>): Promise<Map<string, string>> {
    const resolved = new Map<string, string>();
    for (const term of new Set(terms)) {
      if (!term || codeToId.has(term)) continue;
      const match = await this.skillNormalizer.match(term);
      if (match.skillId && match.matchVia === 'EXACT') resolved.set(term, match.skillId);
    }
    return resolved;
  }

  /**
   * F-17.2: kỹ năng AI để ở unmappedTerms nhưng thực ra có trong cây (qua alias) → thêm vào hồ sơ CV.
   * Nguồn (kinh nghiệm / dự án / mục Kỹ năng…) lấy theo mục CV chứa tên đó, cùng luật với bản LEXICAL (F-05), để kỹ năng
   * chỉ được liệt kê vẫn bị tính giảm. Tên không xuất hiện trong chữ CV thì không thêm (giữ nguyên tắc H3).
   * Mọi tên khớp được đều bị bỏ khỏi `unmapped` (đã có trong cây, job đề xuất kỹ năng không cần đề xuất lại).
   */
  private async skillsFromUnmappedTerms(
    text: string,
    terms: string[],
    resolved: Map<string, string>,
    seenSkillIds: Set<string>,
    unmapped: Set<string>
  ) {
    const added: Array<{
      skillId: string;
      evidence: 'EXPLICIT';
      source: ReturnType<typeof lexicalSkillSource>;
      yearsUsed: number | null;
      lastUsedYear: number | null;
      mentions: number;
      listedInSkillsSection: boolean;
    }> = [];
    let lineSkills: Array<{ section: CvSectionKind; ids: string[] }> | null = null;
    let hasHeadings = false;

    for (const term of terms) {
      const skillId = resolved.get(term);
      if (!skillId) continue;
      unmapped.delete(term);
      if (seenSkillIds.has(skillId)) continue;

      if (!lineSkills) {
        const sections = splitCvBySection(text);
        hasHeadings = sections.hasHeadings;
        lineSkills = [];
        for (const line of sections.lines) {
          lineSkills.push({ section: line.section, ids: await this.skillNormalizer.findAllExact(line.text) });
        }
      }
      const found = lineSkills.filter((l) => l.ids.includes(skillId));
      if (found.length === 0) continue;

      seenSkillIds.add(skillId);
      const sections = new Set(found.map((l) => l.section));
      added.push({
        skillId,
        evidence: 'EXPLICIT',
        source: lexicalSkillSource(sections, hasHeadings),
        yearsUsed: null,
        lastUsedYear: null,
        mentions: found.length,
        listedInSkillsSection: sections.has('SKILLS'),
      });
    }
    return added;
  }

  private async lexicalExtractCv(text: string, idToCode: Map<string, string>) {
    // F-05: ghi nhận kỹ năng nằm ở mục nào. Trước đây mọi kỹ năng đều là SKILL_SECTION, nên FitEngine không
    // phân biệt được "liệt kê ở mục Kỹ năng" với "đã dùng trong kinh nghiệm / dự án".
    const { lines, hasHeadings } = splitCvBySection(text);
    const mentions = new Map<string, { count: number; sections: Set<CvSectionKind> }>();

    const record = (code: string, section: CvSectionKind) => {
      const entry = mentions.get(code) ?? { count: 0, sections: new Set<CvSectionKind>() };
      entry.count += 1;
      entry.sections.add(section);
      mentions.set(code, entry);
    };

    for (const line of lines) {
      const segmentCodes: string[] = [];
      for (const segment of splitIntoSkillSegments(line.text)) {
        const match = await this.skillNormalizer.match(segment);
        const code = match.skillId ? idToCode.get(match.skillId) : undefined;
        if (code && match.confidence >= 0.5) segmentCodes.push(code);
      }
      if (!EVIDENCE_SECTIONS.has(line.section)) {
        for (const code of segmentCodes) record(code, line.section);
        continue;
      }
      // Dòng kinh nghiệm / dự án / học vấn / chứng chỉ thường là câu dài ("Xây dựng API bằng Node.js và MongoDB"):
      // cách cắt đoạn ở trên bỏ đoạn > 80 ký tự và mỗi đoạn chỉ lấy 1 kỹ năng, nên tìm thêm mọi tên kỹ năng trong câu
      // (findAllExact, chỉ khớp alias chính xác, F-02). Mỗi kỹ năng tính 1 lần nhắc cho dòng này.
      const sentenceCodes = (await this.skillNormalizer.findAllExact(line.text))
        .map((id) => idToCode.get(id))
        .filter((code): code is string => Boolean(code));
      for (const code of new Set([...segmentCodes, ...sentenceCodes])) record(code, line.section);
    }

    const skills = Array.from(mentions.entries()).map(([skillCode, entry]) => ({
      skillCode,
      evidence: 'EXPLICIT' as const,
      source: lexicalSkillSource(entry.sections, hasHeadings),
      yearsUsed: null as number | null,
      lastUsedYear: null as number | null,
      mentions: entry.count,
      listedInSkillsSection: entry.sections.has('SKILLS'),
    }));

    return {
      totalYears: null as number | null,
      skills,
      experiences: [] as Array<{ title: string; fromYear: number | null; toYear: number | null; skillCodes: string[]; hasQuantifiedImpact: boolean; bullets: string[] }>,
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

    // F-17.1: mức bắt buộc của mục hiện tại, lấy từ dòng tiêu đề gần nhất phía trên ("Yêu cầu bắt buộc:", "Ưu tiên:").
    // JD hay viết tiêu đề rồi gạch đầu dòng bên dưới; trước đây chỉ xét từ khoá trên CHÍNH dòng có kỹ năng nên mọi
    // gạch đầu dòng thành NICE, JD không còn MUST nào.
    let sectionNecessity: 'MUST' | 'NICE' | null = null;

    for (const line of lines) {
      const normalizedLine = stripDiacriticsLower(line);
      const segments = splitIntoSkillSegments(line);
      const skillCodes = new Set<string>();
      for (const segment of segments) {
        const match = await this.skillNormalizer.match(segment);
        const code = match.skillId ? idToCode.get(match.skillId) : undefined;
        if (code && match.confidence >= 0.5) skillCodes.add(code);
      }
      // F-17.1: gạch đầu dòng dạng câu ("- Thành thạo TypeScript.") không có dấu phân cách nên `match` chỉ thấy tối đa
      // một kỹ năng và hụt khi tên dính dấu chấm cuối câu. Dò thêm mọi tên kỹ năng khớp đúng alias, như lexicalExtractCv.
      for (const id of await this.skillNormalizer.findAllExact(line)) {
        const code = idToCode.get(id);
        if (code) skillCodes.add(code);
      }
      if (skillCodes.size === 0) {
        const heading = jdHeadingNecessity(line);
        if (heading !== undefined) sectionNecessity = heading;
        continue;
      }

      // Từ khoá ngay trên dòng thắng mục ("Ưu tiên: Docker" nằm trong mục bắt buộc vẫn là NICE).
      const necessity: 'MUST' | 'NICE' | 'PLUS' = MUST_KEYWORDS.test(normalizedLine)
        ? 'MUST'
        : NICE_KEYWORDS.test(normalizedLine)
          ? 'NICE'
          : (sectionNecessity ?? 'NICE');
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
