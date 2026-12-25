// Tác dụng: Vòng "tailor CV": xác nhận CONFIRM, gợi ý viết lại bằng AI, so sánh trước/sau.
import { injectable, inject } from 'tsyringe';
import { IAiProvider } from '../../domain/interview/types';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { IFitAssessment, IGapAction, IRewriteSuggestion } from '../../models/fit-assessment.model';
import { ICandidateProfile } from '../../models/candidate-profile.model';
import { AppError } from '../../utils/AppError';
import { SkillNormalizer } from '../taxonomy/SkillNormalizer';
import { rewriteCvBulletWithAi, RewriteActionType } from '../ai/cv-rewrite-prompt';
import { compute } from './FitEngine';
import { FitAssessmentService, confirmationMap, toStoredGapActions } from './FitAssessmentService';
import { ConfirmationAnswer, REWRITABLE_ACTIONS } from './GapClassifier';
import { auditRewrite, extractPlaceholders, templateRewrite } from './RewriteGuard';
import { compareAssessments, AssessmentComparison } from './FitComparison';
import { containsTerm } from './RequirementEvidenceMatcher';

export interface RewriteRequest {
  requirementId: string;
  actionType?: RewriteActionType;
  /** The bullet the user wants rewritten; defaults to the structured CV text at the gap's location. */
  sourceText?: string;
}

const MAX_SOURCE_TEXT = 1000;

// "CV tailoring" loop on top of a FitAssessment: the user answers CONFIRM questions, asks for rewrite
// suggestions on SURFACE/RENAME/QUANTIFY gaps, then re-uploads the CV and compares before/after.
// The score itself is never touched here: it only changes when the CV text changes.
@injectable()
export class CvTailoringService {
  constructor(
    @inject(FitAssessmentService) private readonly fitAssessmentService: FitAssessmentService,
    @inject('IFitAssessmentRepository') private readonly fitAssessmentRepository: IFitAssessmentRepository,
    @inject('IJobRequirementProfileRepository')
    private readonly jobRequirementProfileRepository: IJobRequirementProfileRepository,
    @inject('IAiProvider') private readonly aiProvider: IAiProvider,
    @inject(SkillNormalizer) private readonly skillNormalizer: SkillNormalizer
  ) {}

  private async loadOwned(id: string, userId: string): Promise<IFitAssessment> {
    const assessment = await this.fitAssessmentRepository.findOne({ _id: id, userId });
    if (!assessment) throw new AppError('Không tìm thấy đánh giá độ phù hợp', 404, 'FIT_ASSESSMENT_NOT_FOUND');
    return assessment;
  }

  private async contextFor(assessment: IFitAssessment, userId: string) {
    const { cv, jd, policy } = await this.fitAssessmentService.loadInputs(
      userId,
      assessment.candidateProfileId.toString(),
      assessment.jobProfileId.toString()
    );
    // FITJ-3: dùng lại phán quyết đã lưu để gợi ý / điểm "nếu sửa" tính trên đúng điểm của báo cáo (0 token).
    return this.fitAssessmentService.buildContext(cv, jd, policy, assessment.requirementJudgments);
  }

  async confirm(userId: string, id: string, requirementId: string, answer: ConfirmationAnswer): Promise<IFitAssessment> {
    const assessment = await this.loadOwned(id, userId);
    if (!assessment.breakdown.some((b) => b.requirementId === requirementId)) {
      throw new AppError('Không tìm thấy yêu cầu trong báo cáo', 404, 'REQUIREMENT_NOT_FOUND');
    }

    const confirmations = [
      ...(assessment.confirmations ?? []).filter((c) => c.requirementId !== requirementId),
      { requirementId, answer, answeredAt: new Date() },
    ];
    const ctx = await this.contextFor(assessment, userId);
    const gapActions = this.fitAssessmentService.gapActionsFor(
      ctx,
      compute(ctx.engineInput),
      confirmationMap({ confirmations })
    );

    await this.fitAssessmentRepository.update(id, { confirmations, gapActions: toStoredGapActions(gapActions) } as any);
    return (await this.fitAssessmentRepository.findOwned(id, userId))!;
  }

  private defaultSource(cv: ICandidateProfile, action: IGapAction): { sectionTitle: string | null; sourceText: string } {
    const location = action.locations?.[0];
    if (!location || location.kind === 'SKILL_SECTION') return { sectionTitle: null, sourceText: '' };

    const highlights = cv.interviewInsights?.projectHighlights ?? [];
    if (location.kind === 'PROJECT') {
      const project = cv.projects?.[location.index];
      if (!project) return { sectionTitle: location.title || null, sourceText: '' };
      const highlight = highlights.find((h) => containsTerm(h.name, project.title) || containsTerm(project.title, h.name));
      const parts = [project.summary, highlight?.responsibilities, highlight?.challenges].filter(Boolean);
      return { sectionTitle: project.title, sourceText: parts.join(' ').slice(0, MAX_SOURCE_TEXT) };
    }
    const experience = cv.experiences?.[location.index];
    return { sectionTitle: experience?.title ?? location.title ?? null, sourceText: experience?.title ?? '' };
  }

  async suggestRewrite(userId: string, id: string, request: RewriteRequest): Promise<IRewriteSuggestion> {
    const assessment = await this.loadOwned(id, userId);
    const actionsForRequirement = (assessment.gapActions ?? []).filter((g) => g.requirementId === request.requirementId);
    const action = actionsForRequirement.find(
      (g) => REWRITABLE_ACTIONS.has(g.type) && (!request.actionType || g.type === request.actionType)
    );
    if (!action) {
      if (actionsForRequirement.some((g) => g.type === 'CONFIRM')) {
        throw new AppError(
          'Hãy xác nhận bạn có kỹ năng/yêu cầu này trước khi nhận gợi ý viết lại',
          409,
          'REWRITE_NEEDS_CONFIRMATION'
        );
      }
      throw new AppError('Không có gợi ý chỉnh sửa nào cho yêu cầu này', 404, 'REWRITE_NOT_APPLICABLE');
    }
    const actionType = action.type as RewriteActionType;

    const ctx = await this.contextFor(assessment, userId);
    const { cv, jd, idToNode } = ctx;
    const requirement = jd.requirements.find((r) => r.id === request.requirementId);
    const nameOf = (skillId: unknown) => (skillId ? idToNode.get(String(skillId))?.name.vi ?? null : null);

    const fallback = this.defaultSource(cv, action);
    const sourceText = (request.sourceText?.trim() || fallback.sourceText).slice(0, MAX_SOURCE_TEXT);
    const sectionTitle = fallback.sectionTitle;
    const targetSkill = nameOf(action.targetSkillId);
    const matchedSkill = nameOf(action.matchedSkillId);

    // Technologies the suggestion may name: what the CV already claims, the requirement's own skill
    // for SURFACE/RENAME (the CV shows it weakly, under another name, or the user confirmed it), and
    // anything the user's own sourceText mentions.
    const allowedSkillIds = new Set(cv.skills.map((s) => s.skillId.toString()));
    if (action.targetSkillId && actionType !== 'QUANTIFY') allowedSkillIds.add(String(action.targetSkillId));
    for (const skillId of await this.skillNormalizer.findAllExact(sourceText)) allowedSkillIds.add(skillId);
    const allowedSkills = [...allowedSkillIds].map((sid) => nameOf(sid)).filter((n): n is string => Boolean(n));

    const promptInput = {
      action: actionType,
      requirement: requirement?.rawLabel ?? request.requirementId,
      targetSkill,
      matchedSkill,
      sectionTitle,
      sourceText,
      allowedSkills,
    };
    const ai = await rewriteCvBulletWithAi(this.aiProvider, promptInput);

    // Numbers are only "backed" by the candidate's own text and skill names — never by the JD
    // (copying "3 năm" from the requirement into the CV would be inventing experience).
    // F-04: tiêu đề mục (VD "Thực tập sinh — Công ty ABC") cũng là chữ của chính ứng viên, nên vai trò /
    // bối cảnh có trong tiêu đề được coi là có căn cứ.
    const backingText = `${sourceText} ${sectionTitle ?? ''} ${allowedSkills.join(' ')}`;
    const ownSkillIds = request.sourceText?.trim() ? await this.skillNormalizer.findAllExact(sourceText) : undefined;
    const items: IRewriteSuggestion['items'] = [];
    let rejectedCount = 0;
    for (const suggestion of ai?.suggestions ?? []) {
      const reason = auditRewrite({
        suggested: suggestion.suggested,
        backingText,
        original: sourceText,
        skillIdsInSuggestion: await this.skillNormalizer.findAllExact(suggestion.suggested),
        allowedSkillIds,
        // Luật tráo công nghệ chỉ áp khi người dùng đưa đúng một câu của mình; mặc định `sourceText` là cả mục.
        originalSkillIds: ownSkillIds,
        rename:
          actionType === 'RENAME' && action.matchedSkillId && action.targetSkillId
            ? { from: String(action.matchedSkillId), to: String(action.targetSkillId) }
            : null,
      });
      if (reason) {
        rejectedCount += 1;
        continue;
      }
      items.push({
        original: sourceText,
        suggested: suggestion.suggested,
        rationale: suggestion.rationale,
        placeholders: extractPlaceholders(suggestion.suggested),
      });
    }

    const mode: IRewriteSuggestion['mode'] = items.length > 0 ? 'AI' : 'TEMPLATE';
    if (items.length === 0) {
      const template = templateRewrite(promptInput);
      items.push({ original: sourceText, ...template, placeholders: extractPlaceholders(template.suggested) });
    }

    const entry: IRewriteSuggestion = {
      requirementId: request.requirementId,
      actionType,
      mode,
      items,
      rejectedCount,
      createdAt: new Date(),
    };
    const rewriteSuggestions = [
      ...(assessment.rewriteSuggestions ?? []).filter(
        (s) => !(s.requirementId === request.requirementId && s.actionType === actionType)
      ),
      entry,
    ];
    await this.fitAssessmentRepository.update(id, { rewriteSuggestions } as any);
    return entry;
  }

  async compare(userId: string, id: string): Promise<AssessmentComparison | null> {
    const current = await this.loadOwned(id, userId);
    if (!current.previousAssessmentId) return null;
    const previous = await this.fitAssessmentRepository.findOne({ _id: current.previousAssessmentId, userId });
    if (!previous) return null;

    const jd = await this.jobRequirementProfileRepository.findOne({ _id: current.jobProfileId, userId });
    const labels = new Map((jd?.requirements ?? []).map((r) => [r.id, r.rawLabel]));
    return compareAssessments(previous as any, current as any, labels);
  }
}
