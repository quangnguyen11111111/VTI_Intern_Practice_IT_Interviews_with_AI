// Tác dụng: "CV theo JD": dựng bản nháp từ CandidateProfile, chèn bullet theo gap, tính lại điểm
//   (`projectedScore`) 0 token; get/save/list.
// "CV theo JD": builds a first CV draft from the structured CandidateProfile, offers insertable bullets
// for each CV gap and re-scores the draft — all deterministic, 0 token. The AI rewrite stays an opt-in
// button (CvTailoringService.suggestRewrite).
//
// Honesty rule for the projected score: a gap only counts as fixed when a bullet the user ADDED or
// CHANGED (vs. the generated first draft) in Experience/Projects names the target skill and has no
// unfilled [placeholder]. CONFIRM/LEARN gaps never count — the user must answer "Có" first, which
// turns them into SURFACE.
//
// MATCH-6: câu đề xuất chưa bấm Giữ (`draft.pending`) không tính điểm: mọi nơi tính toán dùng confirmedDraft().
import { injectable, inject } from 'tsyringe';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { IFitAssessment, IGapAction, ITailoredCv, ITailoredCvEntry, ITailoredCvPending } from '../../models/fit-assessment.model';
import { ICandidateProfile } from '../../models/candidate-profile.model';
import { IJobRequirementProfile } from '../../models/job-requirement-profile.model';
import { ISkillNode } from '../../models/skill-node.model';
import { AppError } from '../../utils/AppError';
import { compute, FitBand, FitEngineInput } from './FitEngine';
import { withRequirementFixed } from './GapClassifier';
import { FitAssessmentService } from './FitAssessmentService';
import { containsTerm } from './RequirementEvidenceMatcher';
import { extractPlaceholders, templateRewrite } from './RewriteGuard';
import { redactContacts } from '../intake/CvSanitizer';

export type TailoredCvDraft = Omit<ITailoredCv, 'updatedAt'>;

export interface TailoredCvInsert {
  requirementId: string;
  requirementLabel: string;
  actionType: 'SURFACE' | 'RENAME' | 'QUANTIFY' | 'CONFIRM';
  necessity: 'MUST' | 'NICE' | 'PLUS';
  /** Skill name the bullet must mention to count (null for non-skill requirements). */
  skillName: string | null;
  /** Bullet to insert; empty for CONFIRM (the user must answer first). */
  text: string;
  placeholders: string[];
  target: { kind: 'EXPERIENCE' | 'PROJECT'; index: number } | null;
  /**
   * MATCH-2 bước 4: câu có sẵn trong mục đích mà câu gợi ý (AI "Gợi ý sửa tất cả") viết lại; "Áp dụng" thay đúng câu đó
   * thay vì thêm câu mới. null = thêm câu mới (hoặc câu gốc không còn trong bản nháp).
   */
  replaces: string | null;
  estimatedGain: number;
}

export interface TailoredCvProjection {
  baseScore: number;
  baseBand: FitBand;
  score: number;
  band: FitBand;
  appliedRequirementIds: string[];
  /** Mốc điểm nên đạt (ngưỡng mức STRONG trong FitPolicy, admin sửa được); màn hình đối chiếu vẽ vạch mục tiêu (MATCH-2). */
  targetScore: number;
}

export interface TailoredCvView {
  assessmentId: string;
  jobTitle: string;
  draft: TailoredCvDraft;
  isSaved: boolean;
  updatedAt: Date | null;
  inserts: TailoredCvInsert[];
  projection: TailoredCvProjection;
}

export interface TailoredCvListItem {
  assessmentId: string;
  jobTitle: string;
  score: number;
  updatedAt: Date;
}

export const TAILORED_CV_LIMITS = {
  text: 300,
  summary: 1500,
  listItems: 60,
  entries: 15,
  bullets: 20,
} as const;

// Unfilled "[...]" slot; "[REDACTED]" is the contact mask added by redactContacts, not a slot.
const PLACEHOLDER = /\[(?!REDACTED\])[^[\]]{1,40}\]/;
/** Câu còn ô `[...]` chưa điền (không tính dấu che `[REDACTED]`). */
export const hasUnfilledPlaceholder = (text: string): boolean => PLACEHOLDER.test(text);
const MAX_SKILLS_FROM_PROFILE = 40;

const idOf = (value: unknown): string | null => {
  if (!value) return null;
  const v = value as { _id?: unknown };
  return String(v._id ?? value);
};

// Profile text can carry the sanitizer's "[REDACTED]" mask (e.g. a company name that looked like
// contact data); never put the mask into the user's CV — leave the field for them to fill.
const unmask = (value: string | null | undefined): string =>
  (value ?? '').replace(/\[REDACTED\]/g, '').replace(/\s{2,}/g, ' ').trim();

function period(fromYear: number | null | undefined, toYear: number | null | undefined): string {
  if (!fromYear && !toYear) return '';
  if (fromYear && !toYear) return `${fromYear} – nay`;
  if (!fromYear) return String(toYear);
  return fromYear === toYear ? String(fromYear) : `${fromYear} – ${toYear}`;
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  return values.filter((v) => {
    const key = v.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export interface InitialDraftInput {
  cv: Pick<
    ICandidateProfile,
    'skills' | 'experiences' | 'projects' | 'educations' | 'certifications' | 'totalYears' | 'interviewInsights'
  >;
  jd: Pick<IJobRequirementProfile, 'requirements'>;
  gapActions: Pick<IGapAction, 'requirementId' | 'type' | 'targetSkillId' | 'matchedSkillId'>[];
  /** Requirement ids (from the breakdown) and the CV skill that matched them. */
  breakdown: { requirementId: string; matchedSkillId: unknown; status: string }[];
  skillName: (skillId: string) => string | null;
}

/** First draft generated from the stored profile: JD-relevant skills first, JD naming for RENAME gaps. */
export function buildInitialDraft(input: InitialDraftInput): TailoredCvDraft {
  const { cv, jd, skillName } = input;
  const insights = cv.interviewInsights ?? null;

  // Skills: those that answer a requirement (MUST first), then everything else the CV claims.
  const necessityRank = { MUST: 0, NICE: 1, PLUS: 2 } as const;
  const requirementOrder = [...jd.requirements].sort((a, b) => necessityRank[a.necessity] - necessityRank[b.necessity]);
  const renameBy = new Map(
    input.gapActions
      .filter((a) => a.type === 'RENAME')
      .map((a) => [idOf(a.matchedSkillId) ?? '', idOf(a.targetSkillId)] as const)
  );
  const matchedNames: string[] = [];
  const cvSkillIds = new Set(cv.skills.map((s) => String(s.skillId)));
  const shownAsAlias = new Set<string>(); // tên CV đã nằm trong ngoặc "Tên JD (tên CV)": không liệt kê lại lần nữa
  for (const requirement of requirementOrder) {
    const item = input.breakdown.find((b) => b.requirementId === requirement.id);
    const matched = idOf(item?.matchedSkillId);
    if (!matched) continue;
    const cvName = skillName(matched);
    if (!cvName) continue;
    const renameTarget = renameBy.get(matched);
    const jdName = renameTarget ? skillName(renameTarget) : null;
    if (!jdName || jdName === cvName) matchedNames.push(cvName);
    else if (cvSkillIds.has(renameTarget!)) matchedNames.push(jdName); // CV đã ghi sẵn tên JD dùng
    else {
      matchedNames.push(`${jdName} (${cvName})`);
      shownAsAlias.add(cvName);
    }
  }
  const otherNames = cv.skills
    .map((s) => skillName(String(s.skillId)))
    .filter((n): n is string => Boolean(n) && !shownAsAlias.has(n!));
  const skills = unique([...matchedNames, ...otherNames]).slice(0, MAX_SKILLS_FROM_PROFILE);

  const headline = insights?.currentTitle ?? cv.experiences?.[0]?.title ?? '';
  const strengths = unique(matchedNames.map((n) => n.replace(/ \(.*\)$/, ''))).slice(0, 5);
  const summaryParts = [
    headline
      ? `${headline}${cv.totalYears ? ` với ${cv.totalYears} năm kinh nghiệm` : ''}.`
      : cv.totalYears
        ? `${cv.totalYears} năm kinh nghiệm.`
        : '',
    strengths.length > 0 ? `Thế mạnh: ${strengths.join(', ')}.` : '',
    insights?.businessDomains?.length ? `Lĩnh vực: ${insights.businessDomains.slice(0, 3).join(', ')}.` : '',
  ];

  const highlights = insights?.projectHighlights ?? [];
  const projects: ITailoredCvEntry[] = (cv.projects ?? []).map((p) => {
    const highlight = highlights.find((h) => containsTerm(h.name, p.title) || containsTerm(p.title, h.name));
    return {
      title: unmask(p.title),
      subtitle: unmask(p.role ?? highlight?.role),
      period: '',
      technologies: unique([
        ...(highlight?.technologies ?? []),
        ...(p.skillIds ?? []).map((id) => skillName(String(id)) ?? ''),
      ]),
      bullets: [p.summary, highlight?.responsibilities, highlight?.challenges].map(unmask).filter(Boolean),
    };
  });

  return {
    headline,
    summary: summaryParts.filter(Boolean).join(' '),
    skills,
    achievements: [...(insights?.keyAchievements ?? [])],
    experiences: (cv.experiences ?? []).map((e) => ({
      title: unmask(e.title),
      subtitle: unmask(e.company),
      period: period(e.fromYear, e.toYear),
      technologies: unique((e.skillIds ?? []).map((id) => skillName(String(id)) ?? '')),
      // MATCH-2 bước 3: gạch đầu dòng gốc (hồ sơ bóc tách từ EXTRACT-v5); hồ sơ cũ → [] như trước.
      //   Nằm trong bản nháp đầu nên projectTailoredScore không tính chúng là bằng chứng mới.
      bullets: unique((e.bullets ?? []).map(unmask).filter(Boolean)),
    })),
    projects,
    educations: (cv.educations ?? [])
      .map((e) => [e.degree, e.field].filter(Boolean).join(' – ') + (e.graduationYear ? ` (${e.graduationYear})` : ''))
      .filter((v) => v.trim()),
    certifications: (cv.certifications ?? []).map((c) => (c.year ? `${c.name} (${c.year})` : c.name)),
    languages: (insights?.languages ?? []).map((l) => (l.level ? `${l.language} – ${l.level}` : l.language)),
  };
}

export interface InsertInput {
  gapActions: IGapAction[];
  rewriteSuggestions: IFitAssessment['rewriteSuggestions'];
  requirementLabel: (requirementId: string) => string;
  skillName: (skillId: string) => string | null;
  draft: TailoredCvDraft;
}

/** One insertable bullet per gap the CV can fix; CONFIRM gaps are listed so the user can answer them. */
export function buildInserts(input: InsertInput): TailoredCvInsert[] {
  const inserts: TailoredCvInsert[] = [];
  const seen = new Set<string>();
  for (const action of input.gapActions) {
    if (action.type === 'LEARN') continue;
    const key = `${action.requirementId}:${action.type}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const targetSkillId = idOf(action.targetSkillId);
    const skillName = targetSkillId ? input.skillName(targetSkillId) : null;
    const location = action.locations.find((l) => l.kind !== 'SKILL_SECTION');
    const entries = location?.kind === 'PROJECT' ? input.draft.projects : input.draft.experiences;
    const target =
      location && location.kind !== 'SKILL_SECTION' && entries[location.index]
        ? { kind: location.kind, index: location.index }
        : input.draft.experiences.length > 0
          ? { kind: 'EXPERIENCE' as const, index: 0 }
          : input.draft.projects.length > 0
            ? { kind: 'PROJECT' as const, index: 0 }
            : null;

    let text = '';
    let replaces: string | null = null;
    if (action.type !== 'CONFIRM') {
      const ai = input.rewriteSuggestions?.find(
        (s) => s.requirementId === action.requirementId && s.actionType === action.type && s.items.length > 0
      );
      const matchedId = idOf(action.matchedSkillId);
      text =
        ai?.items[0].suggested ??
        templateRewrite({
          action: action.type as 'SURFACE' | 'RENAME' | 'QUANTIFY',
          requirement: input.requirementLabel(action.requirementId),
          targetSkill: skillName,
          matchedSkill: matchedId ? input.skillName(matchedId) : null,
          sectionTitle: null,
          sourceText: '',
        }).suggested;
      // Câu viết lại chỉ thay được khi câu gốc vẫn còn nguyên văn trong mục đích.
      const original = ai?.items[0].replaces?.trim();
      const entry = target ? (target.kind === 'PROJECT' ? input.draft.projects : input.draft.experiences)[target.index] : null;
      if (original && entry?.bullets.some((b) => b.trim() === original)) replaces = original;
    }

    inserts.push({
      requirementId: action.requirementId,
      requirementLabel: input.requirementLabel(action.requirementId),
      actionType: action.type as TailoredCvInsert['actionType'],
      necessity: action.necessity,
      skillName,
      text,
      placeholders: extractPlaceholders(text),
      target,
      replaces,
      // Không gắn kỹ năng nào thì projectTailoredScore không bao giờ cộng điểm cho câu này: đừng hứa "+N".
      estimatedGain: targetSkillId ? action.estimatedGain : 0,
    });
  }
  return inserts;
}

/**
 * CV gồm đúng những gì người dùng đã xác nhận (MATCH-6): bỏ câu đề xuất chưa Giữ, câu nó đã thay chỗ thì trả về, y như bấm
 * "Bỏ" hết. Khớp theo nội dung như `splitBullets` ở client. Dùng để tính điểm và chọn câu hỏi phỏng vấn.
 */
export function confirmedDraft({ pending, ...draft }: TailoredCvDraft): TailoredCvDraft {
  if (!pending?.length) return draft;
  const confirmed = (entry: ITailoredCvEntry): ITailoredCvEntry => {
    const used = new Set<ITailoredCvPending>();
    return {
      ...entry,
      bullets: entry.bullets.flatMap((bullet) => {
        const item = pending.find((p) => !used.has(p) && p.text.trim() === bullet.trim());
        if (!item) return [bullet];
        used.add(item);
        return item.replaces ? [item.replaces] : [];
      }),
    };
  };
  return { ...draft, experiences: draft.experiences.map(confirmed), projects: draft.projects.map(confirmed) };
}

/** Bullets present in `draft` but not in `initial` (added or edited by the user). */
function userWrittenEvidence(draft: TailoredCvDraft, initial: TailoredCvDraft): string[] {
  const initialBullets = new Set(
    [...initial.experiences, ...initial.projects].flatMap((e) => e.bullets.map((b) => b.trim().toLowerCase()))
  );
  return [...draft.experiences, ...draft.projects]
    .flatMap((e) => e.bullets)
    .map((b) => b.trim())
    .filter((b) => b && !initialBullets.has(b.toLowerCase()) && !PLACEHOLDER.test(b));
}

export interface ProjectionInput {
  engineInput: FitEngineInput;
  gapActions: Pick<IGapAction, 'requirementId' | 'type' | 'targetSkillId'>[];
  skillTerms: (skillId: string) => string[];
  draft: TailoredCvDraft;
  initial: TailoredCvDraft;
}

/** Score of the draft: re-runs FitEngine with every gap the user's own bullets now evidence as fixed. */
export function projectTailoredScore(input: ProjectionInput): TailoredCvProjection {
  const base = compute(input.engineInput);
  const evidence = userWrittenEvidence(input.draft, input.initial);
  let engineInput = input.engineInput;
  const applied: string[] = [];
  for (const action of input.gapActions) {
    if (action.type !== 'SURFACE' && action.type !== 'RENAME') continue;
    const targetSkillId = idOf(action.targetSkillId);
    if (!targetSkillId || applied.includes(action.requirementId)) continue;
    const terms = input.skillTerms(targetSkillId);
    if (!evidence.some((bullet) => terms.some((term) => containsTerm(bullet, term)))) continue;
    engineInput = withRequirementFixed(engineInput, action.requirementId, targetSkillId);
    applied.push(action.requirementId);
  }
  const projected = applied.length > 0 ? compute(engineInput) : base;
  const improved = projected.score >= base.score;
  return {
    baseScore: base.score,
    baseBand: base.band,
    score: improved ? projected.score : base.score,
    band: improved ? projected.band : base.band,
    appliedRequirementIds: applied,
    targetScore: input.engineInput.policy.bands.STRONG,
  };
}

const clip = (value: string, max: number) => redactContacts(value.trim()).slice(0, max);
const clipList = (values: string[], max: number) =>
  values
    .map((v) => clip(v, TAILORED_CV_LIMITS.text))
    .filter(Boolean)
    .slice(0, max);

/** Trims, caps and masks contact data in a user-submitted draft before it is stored. */
export function sanitizeDraft(draft: TailoredCvDraft): TailoredCvDraft {
  const entry = (e: ITailoredCvEntry): ITailoredCvEntry => ({
    title: clip(e.title, 200),
    subtitle: clip(e.subtitle, 200),
    period: e.period.trim().slice(0, 60),
    technologies: clipList(e.technologies, TAILORED_CV_LIMITS.listItems),
    bullets: clipList(e.bullets, TAILORED_CV_LIMITS.bullets),
  });
  const experiences = draft.experiences.slice(0, TAILORED_CV_LIMITS.entries).map(entry);
  const projects = draft.projects.slice(0, TAILORED_CV_LIMITS.entries).map(entry);
  // Cắt / che giống hệt gạch đầu dòng để còn khớp nội dung; câu không còn trong CV thì thôi.
  const lines = new Set([...experiences, ...projects].flatMap((e) => e.bullets.map((b) => b.trim())));
  const pending = (draft.pending ?? [])
    .map((p) => ({
      requirementId: p.requirementId,
      actionType: p.actionType,
      text: clip(p.text, TAILORED_CV_LIMITS.text),
      ...(p.replaces ? { replaces: clip(p.replaces, TAILORED_CV_LIMITS.text) } : {}),
    }))
    .filter((p) => lines.has(p.text.trim()));
  return {
    headline: clip(draft.headline, 200),
    summary: clip(draft.summary, TAILORED_CV_LIMITS.summary),
    skills: clipList(draft.skills, TAILORED_CV_LIMITS.listItems),
    achievements: clipList(draft.achievements, TAILORED_CV_LIMITS.bullets),
    experiences,
    projects,
    educations: clipList(draft.educations, TAILORED_CV_LIMITS.entries),
    certifications: clipList(draft.certifications, TAILORED_CV_LIMITS.entries),
    languages: clipList(draft.languages, TAILORED_CV_LIMITS.entries),
    ...(pending.length > 0 ? { pending } : {}),
  };
}

function toDraft(saved: ITailoredCv): TailoredCvDraft {
  const plain = JSON.parse(JSON.stringify(saved)) as ITailoredCv;
  const { updatedAt: _updatedAt, ...draft } = plain;
  return draft;
}

@injectable()
export class TailoredCvService {
  constructor(
    @inject(FitAssessmentService) private readonly fitAssessmentService: FitAssessmentService,
    @inject('IFitAssessmentRepository') private readonly fitAssessmentRepository: IFitAssessmentRepository,
    @inject('IJobRequirementProfileRepository')
    private readonly jobRequirementProfileRepository: IJobRequirementProfileRepository
  ) {}

  private async loadOwned(id: string, userId: string): Promise<IFitAssessment> {
    const assessment = await this.fitAssessmentRepository.findOne({ _id: id, userId });
    if (!assessment) throw new AppError('Không tìm thấy đánh giá độ phù hợp', 404, 'FIT_ASSESSMENT_NOT_FOUND');
    return assessment;
  }

  private async prepare(assessment: IFitAssessment, userId: string) {
    const { cv, jd, policy } = await this.fitAssessmentService.loadInputs(
      userId,
      assessment.candidateProfileId.toString(),
      assessment.jobProfileId.toString()
    );
    // FITJ-3: phán quyết đã lưu → điểm gốc của bản nháp bằng điểm báo cáo; yêu cầu được sửa thì công thức tính lại
    // (withRequirementFixed bỏ phán quyết của yêu cầu đó). Phán lại sau khi Giữ là việc của FITJ-4.
    const ctx = await this.fitAssessmentService.buildContext(cv, jd, policy, assessment.requirementJudgments);
    const node = (skillId: string): ISkillNode | undefined => ctx.idToNode.get(skillId);
    const skillName = (skillId: string) => node(skillId)?.name.vi ?? node(skillId)?.name.en ?? null;
    const skillTerms = (skillId: string) => {
      const n = node(skillId);
      return n ? unique([n.name.vi, n.name.en, ...(n.aliases ?? [])].filter(Boolean)) : [];
    };
    const labels = new Map(jd.requirements.map((r) => [r.id, r.rawLabel]));
    const initial = buildInitialDraft({
      cv,
      jd,
      gapActions: assessment.gapActions ?? [],
      breakdown: assessment.breakdown,
      skillName,
    });
    return {
      ctx,
      jd,
      initial,
      skillName,
      skillTerms,
      requirementLabel: (id: string) => labels.get(id) ?? id,
    };
  }

  private jobTitleOf(jd: Pick<IJobRequirementProfile, 'interviewInsights' | 'label'> | null): string {
    return jd?.interviewInsights?.jobTitle ?? jd?.label ?? 'JD';
  }

  private view(
    assessment: IFitAssessment,
    prepared: Awaited<ReturnType<TailoredCvService['prepare']>>,
    draft: TailoredCvDraft,
    updatedAt: Date | null
  ): TailoredCvView {
    return {
      assessmentId: String(assessment._id),
      jobTitle: this.jobTitleOf(prepared.jd),
      draft,
      isSaved: updatedAt !== null,
      updatedAt,
      inserts: buildInserts({
        gapActions: assessment.gapActions ?? [],
        rewriteSuggestions: assessment.rewriteSuggestions ?? [],
        requirementLabel: prepared.requirementLabel,
        skillName: prepared.skillName,
        draft,
      }),
      projection: projectTailoredScore({
        engineInput: prepared.ctx.engineInput,
        gapActions: assessment.gapActions ?? [],
        skillTerms: prepared.skillTerms,
        draft: confirmedDraft(draft),
        initial: prepared.initial,
      }),
    };
  }

  async get(userId: string, id: string): Promise<TailoredCvView> {
    const assessment = await this.loadOwned(id, userId);
    const prepared = await this.prepare(assessment, userId);
    const saved = assessment.tailoredCv;
    return this.view(assessment, prepared, saved ? toDraft(saved) : prepared.initial, saved?.updatedAt ?? null);
  }

  async save(userId: string, id: string, draft: TailoredCvDraft): Promise<TailoredCvView> {
    const assessment = await this.loadOwned(id, userId);
    const clean = sanitizeDraft(draft);
    const updatedAt = new Date();
    await this.fitAssessmentRepository.update(id, { tailoredCv: { ...clean, updatedAt } } as any);
    const prepared = await this.prepare(assessment, userId);
    return this.view(assessment, prepared, clean, updatedAt);
  }

  async list(userId: string): Promise<TailoredCvListItem[]> {
    const assessments = await this.fitAssessmentRepository.find(
      { userId, tailoredCv: { $ne: null } },
      { sort: { 'tailoredCv.updatedAt': -1 }, limit: 50 }
    );
    const jobIds = [...new Set(assessments.map((a) => a.jobProfileId.toString()))];
    const jds = jobIds.length
      ? await this.jobRequirementProfileRepository.find({ _id: { $in: jobIds }, userId })
      : [];
    const jdById = new Map(jds.map((jd) => [String(jd._id), jd]));
    return assessments.map((a) => ({
      assessmentId: String(a._id),
      jobTitle: this.jobTitleOf(jdById.get(a.jobProfileId.toString()) ?? null),
      score: a.score,
      updatedAt: a.tailoredCv!.updatedAt,
    }));
  }
}
