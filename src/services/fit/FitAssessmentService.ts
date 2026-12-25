// Tác dụng: Điều phối Fit: load input, dựng context, gọi người phán từng yêu cầu (FITJ-3) rồi FitEngine + GapClassifier +
//   CvQualityLinter, cache theo `inputsHash`, `ENGINE_VERSION`; acknowledge.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: controllers/fit.controller.ts (POST /fit-assessments, acknowledge).
 * assess(): loadInputs (CV, JD, FitPolicy PUBLISHED) → inputsHash (có ENGINE_VERSION + phiên bản prompt người phán) tra cache
 * → buildContext (cây kỹ năng, chênh cấp bậc, khớp lĩnh vực) → FitRequirementJudge.judge (FITJ-3: AI phán từng yêu cầu,
 * câu trích có thật, trung vị 3 lần; lỗi → không phán quyết) → applyJudgments → FitEngine.compute (chấm điểm thuần)
 * → GapClassifier (lỗ hổng → hành động) → CvQualityLinter (11 luật) → lưu FitAssessment (kèm requirementJudgments).
 * Tính lại 0 token sau này (xác nhận, CV theo JD) gọi buildContext(..., assessment.requirementJudgments) để điểm khớp báo cáo.
 * QUY TẮC: đổi logic chấm ở đây hoặc FitEngine/GapClassifier thì PHẢI tăng ENGINE_VERSION (nếu không, cache trả kết quả cũ).
 * → Đọc tiếp: FitEngine.ts (công thức), GapClassifier.ts. Mục 3.5 trong tài liệu.
 */
import { injectable, inject } from 'tsyringe';
import { createHash } from 'node:crypto';
import { ICandidateProfileRepository } from '../../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { IFitPolicyRepository } from '../../repositories/interfaces/IFitPolicyRepository';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import {
  compute,
  FitEngineInput,
  FitEngineRequirement,
  FitEngineResult,
  FitEngineSkill,
  LEVEL_RANK,
  SkillGraph,
} from './FitEngine';
import { CvQualityLinter } from './CvQualityLinter';
import { CvLintInput, JdLintInput } from './rules';
import {
  classifyGaps,
  ConfirmationAnswer,
  GapAction,
  GapCvContext,
  GapRequirementContext,
  isInSkillsSection,
} from './GapClassifier';
import { computeDomainMatch, CvNonSkillEvidence, matchNonSkillRequirement } from './RequirementEvidenceMatcher';
import { AppError } from '../../utils/AppError';
import { IFitAssessment, IGapAction } from '../../models/fit-assessment.model';
import { ICandidateProfile } from '../../models/candidate-profile.model';
import { IJobRequirementProfile } from '../../models/job-requirement-profile.model';
import { IFitPolicy } from '../../models/fit-policy.model';
import { ISkillNode } from '../../models/skill-node.model';
import Level from '../../models/level.model';
import Role from '../../models/role.model';
import { requirementSkillMatch } from './requirement-skill-match';
import { FitRequirementJudge, FitJudgeOutcome } from './FitRequirementJudge';
import { applyJudgments } from './requirement-judgment';
import { IRequirementJudgment } from '../../models/fit-assessment.model';

// v2: non-skill requirements (language/education/experience/unmapped tech) are matched or marked
// UNVERIFIABLE instead of scored 0, domain is computed from extracted insights, PLUS is a bonus.
// v2.1: SOFT requirements are never scored, even when mapped to a taxonomy node.
// v2.2: CV-R02 also treats skills tagged on experiences/projects as "used" (no more false positives
// when the extractor stored a skill once with source SKILL_SECTION).
// v2.3 (F-05): a skill only listed (skills section / self-description), not used in any experience, project,
// education or certificate, scores m × 0.5 capped below PARTIAL (reason LISTED_ONLY) and does not clear a MUST blocker.
// v2.4 (F-17.1): a JD with no scorable MUST requirement takes the MUST group's coverage from the NICE group instead
// of counting it as fully met (which gave every CV 70 free points).
// v2.5 (FITYEARS-1): no formula change here; CV inputs changed (years from experience dates, strength by usage),
// so assessments cached under v2.4 must be recomputed.
// v2.6 (FITAND-1): a requirement with several skills is ALL (mean of each skill, report points at the weakest)
// unless its wording offers a choice ("hoặc", "or", "/"); soft skills inside a technical requirement are dropped.
// v2.7 (FITNICE-1): an empty NICE group takes the MUST group's coverage instead of counting as fully met (20 free
// points for every CV when the JD has only MUST + PLUS), mirroring v2.4 for an empty MUST group.
// v2.8 (MATCH-2 bước 5): no score change; a parent-skill match (CV says React, JD needs Next.js) is now CONFIRM instead
// of RENAME, so the CV draft never claims a skill the candidate did not state.
// v3.0 (FITJ-3): an LLM judge rates each non-soft requirement (DU / MOT_PHAN / CHUYEN_DOI / KHONG_CO) from the extracted CV
// with verified quotes, median of 3 calls; its level sets m (FitEngine JUDGE_LEVEL_MATCH). Formula only where it abstains.
export const ENGINE_VERSION = 'FIT-v3.0';

type SkillPresenceCv = Pick<ICandidateProfile, 'skills' | 'experiences' | 'projects'>;

/** Where each CV skill appears; experience/project skillIds count as "used" too (same source as GapClassifier). */
export function buildSkillPresence(cv: SkillPresenceCv) {
  const presence = new Map<string, { inSkillsSection: boolean; inExperienceOrProject: boolean }>();
  for (const s of cv.skills) {
    const id = s.skillId.toString();
    const entry = presence.get(id) ?? { inSkillsSection: false, inExperienceOrProject: false };
    if (isInSkillsSection(s)) entry.inSkillsSection = true;
    if (s.source === 'EXPERIENCE' || s.source === 'PROJECT') entry.inExperienceOrProject = true;
    presence.set(id, entry);
  }
  const used = new Set(
    [...(cv.experiences ?? []), ...(cv.projects ?? [])].flatMap((x) => (x.skillIds ?? []).map((id) => id.toString()))
  );
  for (const [id, entry] of presence) if (used.has(id)) entry.inExperienceOrProject = true;
  return presence;
}

/**
 * F-05: id các kỹ năng "chỉ được liệt kê": không dùng trong kinh nghiệm / dự án (buildSkillPresence) và cũng không
 * đến từ học vấn hay chứng chỉ. FitEngine tính các kỹ năng này với hệ số LISTED_ONLY_FACTOR.
 */
export function listedOnlySkillIds(cv: SkillPresenceCv): Set<string> {
  const otherEvidence = new Set(
    cv.skills.filter((s) => s.source === 'EDUCATION' || s.source === 'CERT').map((s) => s.skillId.toString())
  );
  const result = new Set<string>();
  for (const [id, entry] of buildSkillPresence(cv)) {
    if (!entry.inExperienceOrProject && !otherEvidence.has(id)) result.add(id);
  }
  return result;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Everything needed to (re)run FitEngine and GapClassifier for one CV × JD pair. */
export interface FitComputationContext {
  cv: ICandidateProfile;
  jd: IJobRequirementProfile;
  policy: IFitPolicy;
  engineInput: FitEngineInput;
  idToNode: Map<string, ISkillNode>;
  seniorityDelta: number | null;
  gapRequirements: GapRequirementContext[];
  gapCv: GapCvContext;
}

export function toStoredGapActions(actions: GapAction[]): IGapAction[] {
  return actions.map((a) => ({ ...a, targetSkillId: a.targetSkillId as any, matchedSkillId: a.matchedSkillId as any }));
}

export function confirmationMap(assessment: Pick<IFitAssessment, 'confirmations'>): Record<string, ConfirmationAnswer> {
  return Object.fromEntries((assessment.confirmations ?? []).map((c) => [c.requirementId, c.answer]));
}

@injectable()
export class FitAssessmentService {
  constructor(
    @inject('ICandidateProfileRepository') private readonly candidateProfileRepository: ICandidateProfileRepository,
    @inject('IJobRequirementProfileRepository')
    private readonly jobRequirementProfileRepository: IJobRequirementProfileRepository,
    @inject('IFitPolicyRepository') private readonly fitPolicyRepository: IFitPolicyRepository,
    @inject('IFitAssessmentRepository') private readonly fitAssessmentRepository: IFitAssessmentRepository,
    @inject('ISkillNodeRepository') private readonly skillNodeRepository: ISkillNodeRepository,
    @inject(CvQualityLinter) private readonly cvQualityLinter: CvQualityLinter,
    // FITJ-3: tuỳ chọn để test cũ tạo service bằng `new` với 6 tham số vẫn chạy (không có = chỉ công thức).
    @inject(FitRequirementJudge) private readonly requirementJudge?: FitRequirementJudge
  ) {}

  /** Phần khoá bộ đệm theo người phán: bật / tắt, đổi prompt, model hay nhiệt độ thì báo cáo phải tính lại. */
  private judgeCacheKey(): string {
    return this.requirementJudge?.cacheKey() ?? 'NOJUDGE';
  }

  async loadInputs(userId: string, candidateProfileId: string, jobProfileId: string) {
    const [cv, jd, policy] = await Promise.all([
      this.candidateProfileRepository.findOne({ _id: candidateProfileId, userId, status: 'ACTIVE' }),
      this.jobRequirementProfileRepository.findOne({ _id: jobProfileId, userId, status: 'ACTIVE' }),
      this.fitPolicyRepository.findPublished(),
    ]);

    if (!cv) throw new AppError('Không tìm thấy hồ sơ ứng viên', 404, 'CANDIDATE_PROFILE_NOT_FOUND');
    if (!jd) throw new AppError('Không tìm thấy yêu cầu công việc', 404, 'JOB_PROFILE_NOT_FOUND');
    if (!policy) throw new AppError('Chưa có FitPolicy được publish', 500, 'FIT_POLICY_NOT_FOUND');
    return { cv, jd, policy };
  }

  /**
   * `judgments` (FITJ-3): phán quyết đã lưu trên báo cáo; truyền khi tính lại 0 token (xác nhận, CV theo JD) để điểm khớp
   * với báo cáo. Không truyền = chỉ công thức.
   */
  async buildContext(
    cv: ICandidateProfile,
    jd: IJobRequirementProfile,
    policy: IFitPolicy,
    judgments?: ReadonlyArray<Pick<IRequirementJudgment, 'requirementId' | 'level' | 'listedOnly'>> | null
  ): Promise<FitComputationContext> {
    const skillNodes = await this.skillNodeRepository.findAllActive();
    const idToNode = new Map(skillNodes.map((n) => [(n._id as any).toString(), n]));
    const skillGraph: SkillGraph = {};
    for (const node of skillNodes) {
      const ancestors: string[] = [];
      let cursor = node.parentId ? idToNode.get(node.parentId.toString()) : null;
      // SKILL-1: dữ liệu cha-con lỗi (tự trỏ, A→B→A) không được làm vòng lặp chạy mãi và treo máy chủ.
      const seen = new Set<string>([(node._id as any).toString()]);
      while (cursor) {
        const cursorId = (cursor._id as any).toString();
        if (seen.has(cursorId)) break;
        seen.add(cursorId);
        ancestors.push(cursorId);
        cursor = cursor.parentId ? idToNode.get(cursor.parentId.toString()) ?? null : null;
      }
      skillGraph[(node._id as any).toString()] = {
        ancestors,
        relatedIds: (node.relatedIds ?? []).map((id) => id.toString()),
      };
    }

    const listedOnly = listedOnlySkillIds(cv);
    const cvSkills: FitEngineSkill[] = cv.skills.map((s) => ({
      skillId: s.skillId.toString(),
      evidence: s.evidence,
      yearsUsed: s.yearsUsed,
      lastUsedYear: s.lastUsedYear,
      strength: s.strength,
      listedOnly: listedOnly.has(s.skillId.toString()),
    }));

    const cvInsights = cv.interviewInsights ?? null;
    const jdInsights = jd.interviewInsights ?? null;
    const techStackTerms = cvInsights
      ? Object.values(cvInsights.techStack ?? {}).flatMap((list) => (Array.isArray(list) ? list : []))
      : [];
    const evidence: CvNonSkillEvidence = {
      aiExtracted: cv.extractionMode === 'AI',
      totalYears: cv.totalYears ?? null,
      languages: cvInsights?.languages ?? [],
      educations: (cv.educations ?? []).map((e) => ({ degree: e.degree ?? null, field: e.field ?? null })),
      certificationNames: (cv.certifications ?? []).map((c) => c.name),
      freeTextTerms: [
        ...(cv.unmappedTerms ?? []),
        ...techStackTerms,
        ...(cvInsights?.projectHighlights ?? []).flatMap((p) => p.technologies ?? []),
        ...cvSkills.flatMap((s) => {
          const node = idToNode.get(s.skillId);
          return node ? [node.name?.vi, node.name?.en].filter((v): v is string => Boolean(v)) : [];
        }),
      ],
    };
    const minYearsOverall = jdInsights?.minYearsOverall ?? null;

    const requirements: FitEngineRequirement[] = jd.requirements.map((r) => {
      // Soft skills can be mapped to taxonomy nodes ("Giải quyết vấn đề"), but a CV cannot prove
      // them: scoring them as MISSING would make "teamwork" a MUST blocker. Always UNVERIFIABLE.
      const allIds = r.category === 'SOFT' ? [] : r.skillIds.map((id) => id.toString());
      // FITAND-1: "JavaScript và ReactJS" = cần cả hai (ALL); "Redux hoặc Zustand" = một trong hai (ANY).
      const skillMatch = requirementSkillMatch(r.rawLabel);
      // Cùng lý do với SOFT ở trên: kỹ năng mềm nằm lẫn trong yêu cầu "và" có kỹ năng kỹ thuật ("Git trong làm việc
      // nhóm", "mentoring, code review") thành tuỳ chọn: CV có thì được tính, thiếu thì không bị trừ.
      // Yêu cầu "hoặc" và yêu cầu chỉ có kỹ năng mềm giữ như cũ.
      const softIds = allIds.filter((id) => idToNode.get(id)?.kind === 'SOFT_SKILL');
      const splitSoft = skillMatch === 'ALL' && softIds.length > 0 && softIds.length < allIds.length;
      const skillIds = splitSoft ? allIds.filter((id) => !softIds.includes(id)) : allIds;
      const base: FitEngineRequirement = {
        id: r.id,
        skillIds,
        necessity: r.necessity,
        minYears: r.minYears,
        weight: r.weight,
        skillMatch,
        ...(splitSoft ? { optionalSkillIds: softIds } : {}),
      };
      if (skillIds.length > 0) return base;
      return {
        ...base,
        ...matchNonSkillRequirement(
          { rawLabel: r.rawLabel ?? '', category: r.category, minYears: r.minYears },
          evidence,
          minYearsOverall
        ),
      };
    });

    const [cvLevel, jdLevel] = await Promise.all([
      cv.seniorityGuess ? Level.findById(cv.seniorityGuess).lean() : null,
      jd.levelId ? Level.findById(jd.levelId).lean() : null,
    ]);
    const seniorityDelta =
      cvLevel && jdLevel && LEVEL_RANK[cvLevel.code] !== undefined && LEVEL_RANK[jdLevel.code] !== undefined
        ? LEVEL_RANK[cvLevel.code] - LEVEL_RANK[jdLevel.code]
        : null;

    const domainMatch = computeDomainMatch(
      [jd.domain, ...(jdInsights?.domainKnowledge ?? [])].filter((v): v is string => Boolean(v)),
      cvInsights?.businessDomains ?? []
    );

    const engineInput: FitEngineInput = applyJudgments({
      cvSkills,
      requirements,
      skillGraph,
      policy: {
        groupWeights: policy.groupWeights,
        matchStrength: policy.matchStrength,
        recencyFactor: policy.recencyFactor,
        evidenceFactor: policy.evidenceFactor,
        seniorityFactor: policy.seniorityFactor,
        bands: policy.bands,
        blockerWeightThreshold: policy.blockerWeightThreshold,
        plusBonusMax: policy.plusBonusMax,
        // FITJ-5 (policy cũ không có → FitEngine dùng mặc định = cách chấm cũ).
        mustWeakestWeight: policy.mustWeakestWeight,
        blockerMode: policy.blockerMode,
        judgeLevelMatch: policy.judgeLevelMatch?.DU !== undefined
          ? { DU: policy.judgeLevelMatch.DU, MOT_PHAN: policy.judgeLevelMatch.MOT_PHAN, CHUYEN_DOI: policy.judgeLevelMatch.CHUYEN_DOI }
          : undefined,
      },
      seniorityDelta,
      domainMatch,
    }, judgments);

    return {
      cv,
      jd,
      policy,
      engineInput,
      idToNode,
      seniorityDelta,
      gapRequirements: jd.requirements.map((r) => ({
        id: r.id,
        necessity: r.necessity,
        category: r.category,
        skillIds: r.skillIds.map((id) => id.toString()),
      })),
      gapCv: {
        skills: cv.skills.map((s) => ({
          skillId: s.skillId.toString(),
          source: s.source,
          listedInSkillsSection: s.listedInSkillsSection ?? null,
        })),
        experiences: (cv.experiences ?? []).map((e) => ({
          title: e.title ?? '',
          skillIds: (e.skillIds ?? []).map((id) => id.toString()),
          hasQuantifiedImpact: Boolean(e.hasQuantifiedImpact),
        })),
        projects: (cv.projects ?? []).map((p) => ({
          title: p.title ?? '',
          skillIds: (p.skillIds ?? []).map((id) => id.toString()),
        })),
      },
    };
  }

  gapActionsFor(ctx: FitComputationContext, result: FitEngineResult, confirmations: Record<string, ConfirmationAnswer>) {
    return classifyGaps({
      engineInput: ctx.engineInput,
      result,
      requirements: ctx.gapRequirements,
      cv: ctx.gapCv,
      confirmations,
    });
  }

  async assess(userId: string, candidateProfileId: string, jobProfileId: string): Promise<IFitAssessment> {
    const { cv, jd, policy } = await this.loadInputs(userId, candidateProfileId, jobProfileId);

    // editHash: hồ sơ đã sửa ở bước xác nhận (intake.controller) → khoá mới; chưa sửa → giữ khoá cũ theo sourceHash.
    const cvKey = cv.editHash ?? cv.sourceHash;
    const jdKey = jd.editHash ?? jd.sourceHash;
    const inputsHash = sha256(`${cvKey}:${jdKey}:${policy.version}:${ENGINE_VERSION}:${this.judgeCacheKey()}`);
    const cached = await this.fitAssessmentRepository.findByUserAndInputsHash(userId, inputsHash);
    if (cached) return cached;

    // P1-7: surface to the report when the underlying CV/JD text had to fall back to
    // the LEXICAL extractor (e.g. GEMINI_API_KEY unset or the provider errored), so
    // the FE can show a degraded-accuracy banner instead of presenting it as a normal run.
    const degradedInputs = cv.extractionMode === 'LEXICAL' || jd.extractionMode === 'LEXICAL';

    const formulaCtx = await this.buildContext(cv, jd, policy);
    const { idToNode } = formulaCtx;
    const nameFor = (skillId: string) => idToNode.get(skillId)?.name.vi ?? skillId;

    // FITJ-3: người phán từng yêu cầu. Không có phán quyết (tắt, LEXICAL, AI lỗi) → công thức như FIT-v2.8.
    const judging: FitJudgeOutcome = this.requirementJudge
      ? await this.requirementJudge.judge({
          cv,
          jd,
          nameOf: (skillId) => idToNode.get(skillId)?.name.vi ?? idToNode.get(skillId)?.name.en ?? null,
          degraded: degradedInputs,
        })
      : { meta: { mode: 'OFF', reasonCode: 'DISABLED', runs: 0, validRuns: 0, promptVersion: null }, judgments: [] };
    const ctx: FitComputationContext = { ...formulaCtx, engineInput: applyJudgments(formulaCtx.engineInput, judging.judgments) };
    const { engineInput } = ctx;
    const result = compute(engineInput);

    const jdRole = jd.roleId ? await Role.findById(jd.roleId).lean() : null;

    const skillPresence = buildSkillPresence(cv);

    const cvLintInput: CvLintInput = {
      hasSkillsSection: cv.skills.some((s) => isInSkillsSection(s)),
      skills: Array.from(skillPresence.entries()).map(([skillId, presence]) => ({
        skillId,
        label: nameFor(skillId),
        inSkillsSection: presence.inSkillsSection,
        inExperienceOrProject: presence.inExperienceOrProject,
        yearsUsed: cv.skills.find((s) => s.skillId.toString() === skillId)?.yearsUsed ?? null,
      })),
      // No raw CV text is retained (privacy policy §9 S2); experience/project text is the
      // closest available proxy for "bullet lines" when checking for quantified impact.
      bulletLines: [...cv.experiences.map((e) => e.title), ...cv.projects.map((p) => p.summary)],
      experiences: cv.experiences.map((e) => ({ fromYear: e.fromYear, toYear: e.toYear })),
      hasGithubOrPortfolioLink: cv.hasPortfolioLink,
      hasTextLayer: cv.parseQuality.hasTextLayer,
      pageCount: null,
      totalYears: cv.totalYears,
      isDeveloperRole: jdRole ? /DEVELOPER|ENGINEER/.test(jdRole.code) : true,
    };

    const jdLintInput: JdLintInput = {
      requirements: jd.requirements.map((r) => ({
        skillId: r.skillIds[0]?.toString() ?? null,
        label: r.skillIds[0] ? nameFor(r.skillIds[0].toString()) : r.rawLabel,
        necessity: r.necessity,
        minYears: r.minYears,
      })),
    };

    const lintResult = this.cvQualityLinter.lint(cvLintInput, jdLintInput, policy.enabledCvRules);

    const requirementSkillIds = new Set(engineInput.requirements.flatMap((r) => r.skillIds));
    const extraStrengths = cv.skills
      .filter((s) => s.strength >= 0.7 && !requirementSkillIds.has(s.skillId.toString()))
      .map((s) => s.skillId);

    // One learning item per skill: for "React or Vue" pick the option the CV is closest to
    // (the matched skill, when it is one of the requirement's options), not always the first.
    const learningBySkill = new Map<string, { skillId: string; priority: 'High' | 'Medium' | 'Low'; gapScore: number; resourceIds: [] }>();
    for (const b of result.breakdown) {
      if (b.status !== 'MISSING' && b.status !== 'WEAK_EVIDENCE') continue;
      const requirement = engineInput.requirements.find((r) => r.id === b.requirementId);
      if (!requirement || requirement.skillIds.length === 0) continue;
      const skillId =
        b.targetSkillId ??
        (b.matchedSkillId && requirement.skillIds.includes(b.matchedSkillId) ? b.matchedSkillId : requirement.skillIds[0]);
      const item = {
        skillId,
        priority: (requirement.necessity === 'MUST' ? 'High' : requirement.necessity === 'NICE' ? 'Medium' : 'Low') as
          | 'High'
          | 'Medium'
          | 'Low',
        gapScore: requirement.weight * (1 - b.matchStrength),
        resourceIds: [] as [],
      };
      const existing = learningBySkill.get(skillId);
      if (!existing || item.gapScore > existing.gapScore) learningBySkill.set(skillId, item);
    }
    const learningPlan = [...learningBySkill.values()].sort((a, b) => b.gapScore - a.gapScore);

    const gapActions = this.gapActionsFor(ctx, result, {});
    const previous = await this.fitAssessmentRepository.findLatestForJob(userId, jobProfileId);

    return this.fitAssessmentRepository.create({
      userId: userId as any,
      candidateProfileId: candidateProfileId as any,
      jobProfileId: jobProfileId as any,
      fitPolicyVersion: policy.version,
      inputsHash,
      score: result.score,
      band: result.band,
      mustCoverage: result.mustCoverage,
      niceCoverage: result.niceCoverage,
      plusCoverage: result.plusCoverage,
      domainMatch: engineInput.domainMatch,
      seniorityDelta: ctx.seniorityDelta ?? 0,
      hasBlocker: result.hasBlocker,
      breakdown: result.breakdown.map((b) => ({
        requirementId: b.requirementId,
        status: b.status,
        matchedSkillId: b.matchedSkillId as any,
        matchVia: b.matchVia,
        matchStrength: b.matchStrength,
        contribution: b.contribution,
        reasonCode: b.reasonCode,
        judgeLevel: b.judgeLevel ?? null,
      })) as any,
      requirementJudgments: judging.judgments,
      judge: judging.meta,
      extraStrengths: extraStrengths as any,
      cvFindings: lintResult.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        message: f.message,
        suggestion: f.suggestion,
      })),
      learningPlan: learningPlan as any,
      gapActions: toStoredGapActions(gapActions),
      confirmations: [],
      rewriteSuggestions: [],
      previousAssessmentId: previous ? (previous._id as any) : null,
      recommendedMode: result.recommendedMode,
      degradedInputs,
      acknowledgedAt: null,
      computedAt: new Date(),
      engineVersion: ENGINE_VERSION,
    } as any);
  }

  async acknowledge(id: string, userId: string): Promise<IFitAssessment> {
    const assessment = await this.fitAssessmentRepository.findOwned(id, userId);
    if (!assessment) throw new AppError('Không tìm thấy đánh giá độ phù hợp', 404, 'FIT_ASSESSMENT_NOT_FOUND');
    const updated = await this.fitAssessmentRepository.update(id, { acknowledgedAt: new Date() } as any);
    return updated!;
  }
}
