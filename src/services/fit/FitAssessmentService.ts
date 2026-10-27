import { injectable, inject } from 'tsyringe';
import { createHash } from 'node:crypto';
import { ICandidateProfileRepository } from '../../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { IFitPolicyRepository } from '../../repositories/interfaces/IFitPolicyRepository';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { compute, FitEngineRequirement, FitEngineSkill, LEVEL_RANK, SkillGraph } from './FitEngine';
import { CvQualityLinter } from './CvQualityLinter';
import { CvLintInput, JdLintInput } from './rules';
import { AppError } from '../../utils/AppError';
import { IFitAssessment } from '../../models/FitAssessment';
import Level from '../../models/level.model';
import Role from '../../models/role.model';

export const ENGINE_VERSION = 'FIT-v1';

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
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
    @inject(CvQualityLinter) private readonly cvQualityLinter: CvQualityLinter
  ) {}

  async assess(userId: string, candidateProfileId: string, jobProfileId: string): Promise<IFitAssessment> {
    const [cv, jd, policy] = await Promise.all([
      this.candidateProfileRepository.findOne({ _id: candidateProfileId, userId, status: 'ACTIVE' }),
      this.jobRequirementProfileRepository.findOne({ _id: jobProfileId, userId, status: 'ACTIVE' }),
      this.fitPolicyRepository.findPublished(),
    ]);

    if (!cv) throw new AppError('Không tìm thấy hồ sơ ứng viên', 404, 'CANDIDATE_PROFILE_NOT_FOUND');
    if (!jd) throw new AppError('Không tìm thấy yêu cầu công việc', 404, 'JOB_PROFILE_NOT_FOUND');
    if (!policy) throw new AppError('Chưa có FitPolicy được publish', 500, 'FIT_POLICY_NOT_FOUND');

    const inputsHash = sha256(`${cv.sourceHash}:${jd.sourceHash}:${policy.version}:${ENGINE_VERSION}`);
    const cached = await this.fitAssessmentRepository.findByUserAndInputsHash(userId, inputsHash);
    if (cached) return cached;

    const skillNodes = await this.skillNodeRepository.findAllActive();
    const idToNode = new Map(skillNodes.map((n) => [(n._id as any).toString(), n]));
    const skillGraph: SkillGraph = {};
    for (const node of skillNodes) {
      const ancestors: string[] = [];
      let cursor = node.parentId ? idToNode.get(node.parentId.toString()) : null;
      while (cursor) {
        ancestors.push((cursor._id as any).toString());
        cursor = cursor.parentId ? idToNode.get(cursor.parentId.toString()) ?? null : null;
      }
      skillGraph[(node._id as any).toString()] = {
        ancestors,
        relatedIds: node.relatedIds.map((id) => id.toString()),
      };
    }

    const cvSkills: FitEngineSkill[] = cv.skills.map((s) => ({
      skillId: s.skillId.toString(),
      evidence: s.evidence,
      yearsUsed: s.yearsUsed,
      lastUsedYear: s.lastUsedYear,
      strength: s.strength,
    }));

    const requirements: FitEngineRequirement[] = jd.requirements.map((r) => ({
      id: r.id,
      skillIds: r.skillIds.map((id) => id.toString()),
      necessity: r.necessity,
      minYears: r.minYears,
      weight: r.weight,
    }));

    const [cvLevel, jdLevel, jdRole] = await Promise.all([
      cv.seniorityGuess ? Level.findById(cv.seniorityGuess).lean() : null,
      jd.levelId ? Level.findById(jd.levelId).lean() : null,
      jd.roleId ? Role.findById(jd.roleId).lean() : null,
    ]);
    const seniorityDelta =
      cvLevel && jdLevel && LEVEL_RANK[cvLevel.code] !== undefined && LEVEL_RANK[jdLevel.code] !== undefined
        ? LEVEL_RANK[cvLevel.code] - LEVEL_RANK[jdLevel.code]
        : null;

    // CandidateProfile does not carry a reliable "domain of past work" signal today,
    // so we stay neutral (0.5) rather than fabricate precision we don't have.
    const domainMatch = jd.domain ? 0.5 : null;

    // P1-7: surface to the report when the underlying CV/JD text had to fall back to
    // the LEXICAL extractor (e.g. GEMINI_API_KEY unset or the provider errored), so
    // the FE can show a degraded-accuracy banner instead of presenting it as a normal run.
    const degradedInputs = cv.extractionMode === 'LEXICAL' || jd.extractionMode === 'LEXICAL';

    const result = compute({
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
      },
      seniorityDelta,
      domainMatch,
    });

    const nameFor = (skillId: string) => idToNode.get(skillId)?.name.vi ?? skillId;

    const skillPresence = new Map<string, { inSkillsSection: boolean; inExperienceOrProject: boolean }>();
    for (const s of cv.skills) {
      const id = s.skillId.toString();
      const entry = skillPresence.get(id) ?? { inSkillsSection: false, inExperienceOrProject: false };
      if (s.source === 'SKILL_SECTION') entry.inSkillsSection = true;
      if (s.source === 'EXPERIENCE' || s.source === 'PROJECT') entry.inExperienceOrProject = true;
      skillPresence.set(id, entry);
    }

    const cvLintInput: CvLintInput = {
      hasSkillsSection: cv.skills.some((s) => s.source === 'SKILL_SECTION'),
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

    const extraStrengths = cv.skills
      .filter((s) => s.strength >= 0.7 && !requirements.some((r) => r.skillIds.includes(s.skillId.toString())))
      .map((s) => s.skillId);

    const learningPlan = result.breakdown
      .filter((b) => b.status === 'MISSING' || b.status === 'WEAK_EVIDENCE')
      .map((b) => {
        const requirement = jd.requirements.find((r) => r.id === b.requirementId);
        const skillId = requirement?.skillIds[0];
        if (!skillId) return null;
        return {
          skillId,
          priority: (requirement!.necessity === 'MUST' ? 'High' : 'Medium') as 'High' | 'Medium' | 'Low',
          gapScore: requirement!.weight * (1 - b.matchStrength),
          resourceIds: [],
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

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
      seniorityDelta: seniorityDelta ?? 0,
      hasBlocker: result.hasBlocker,
      breakdown: result.breakdown.map((b) => ({
        requirementId: b.requirementId,
        status: b.status,
        matchedSkillId: b.matchedSkillId as any,
        matchVia: b.matchVia,
        matchStrength: b.matchStrength,
        contribution: b.contribution,
        reasonCode: b.reasonCode,
      })) as any,
      extraStrengths: extraStrengths as any,
      cvFindings: lintResult.findings.map((f) => ({
        ruleId: f.ruleId,
        severity: f.severity,
        message: f.message,
        suggestion: f.suggestion,
      })),
      learningPlan: learningPlan as any,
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
