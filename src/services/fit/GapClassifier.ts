// Tác dụng: Biến kết quả FitEngine thành hành động sửa CV (SURFACE/RENAME/CONFIRM/LEARN…), nguyên tắc
//   trung thực.
// Turns a FitEngine result into "what should I change in my CV" actions. Pure, 0 token.
// The key rule is honesty: a requirement the CV does not show is never turned into "add it to your
// CV" until the user confirms they actually have it (CONFIRM → SURFACE), otherwise it is LEARN.
// estimatedGain is a what-if: re-run compute() as if the gap were fully fixed, so it is exact for the
// current policy and costs no AI call.
import {
  compute,
  FitBand,
  FitBreakdownItem,
  FitEngineInput,
  FitEngineResult,
  FitEngineSkill,
  Necessity,
} from './FitEngine';
import { RequirementCategory } from './RequirementEvidenceMatcher';

export type GapActionType = 'SURFACE' | 'RENAME' | 'QUANTIFY' | 'CONFIRM' | 'LEARN';
export type ConfirmationAnswer = 'HAVE' | 'NOT_HAVE';

/** Action types the CV rewrite advisor is allowed to write text for. */
export const REWRITABLE_ACTIONS: ReadonlySet<GapActionType> = new Set(['SURFACE', 'RENAME', 'QUANTIFY']);

export interface GapRequirementContext {
  id: string;
  necessity: Necessity;
  category: RequirementCategory | undefined;
  skillIds: string[];
}

export interface GapCvContext {
  skills: { skillId: string; source: string; listedInSkillsSection?: boolean | null }[];
  experiences: { title: string; skillIds: string[]; hasQuantifiedImpact: boolean }[];
  projects: { title: string; skillIds: string[] }[];
}

export interface GapLocation {
  kind: 'EXPERIENCE' | 'PROJECT' | 'SKILL_SECTION';
  index: number;
  title: string;
}

export interface GapAction {
  requirementId: string;
  type: GapActionType;
  necessity: Necessity;
  reasonCode: string;
  targetSkillId: string | null;
  matchedSkillId: string | null;
  locations: GapLocation[];
  estimatedGain: number;
  projectedScore: number;
  projectedBand: FitBand;
  confirmation: ConfirmationAnswer | null;
}

export interface ClassifyGapsParams {
  engineInput: FitEngineInput;
  result: FitEngineResult;
  requirements: GapRequirementContext[];
  cv: GapCvContext;
  confirmations?: Record<string, ConfirmationAnswer>;
}

// Shortfalls that are facts about the candidate (too few years, degree in another field, a related
// but different skill): rewriting cannot fix them unless the CV under-reports reality.
const FACTUAL_SHORTFALL_CODES = new Set(['YEARS_SHORT', 'RELATED_ONLY']);
const MAX_QUANTIFY_ACTIONS = 3;
const NECESSITY_RANK: Record<Necessity, number> = { MUST: 0, NICE: 1, PLUS: 2 };

function confirmOr(confirmation: ConfirmationAnswer | null, haveType: GapActionType): GapActionType {
  if (confirmation === 'HAVE') return haveType;
  if (confirmation === 'NOT_HAVE') return 'LEARN';
  return 'CONFIRM';
}

/**
 * `cvIsNarrower` (FIT-v2.8): khớp cha / con chỉ là "khác tên" khi CV ghi kỹ năng CON của kỹ năng JD cần (PostgreSQL → SQL).
 * Chiều ngược lại (CV ghi React, JD cần Next.js) thì CV chưa hề nói có kỹ năng đó: phải hỏi, không được tự đổi tên.
 */
function actionTypeFor(
  item: FitBreakdownItem,
  confirmation: ConfirmationAnswer | null,
  cvIsNarrower: boolean
): GapActionType {
  if (item.status === 'UNVERIFIABLE' || (item.status === 'MISSING' && item.matchVia === 'NONE')) {
    return confirmOr(confirmation, 'SURFACE');
  }
  if (item.matchVia === 'HIERARCHY') return cvIsNarrower ? 'RENAME' : confirmOr(confirmation, 'SURFACE');
  if (item.matchVia === 'RELATED' || FACTUAL_SHORTFALL_CODES.has(item.reasonCode)) {
    return confirmOr(confirmation, 'SURFACE');
  }
  return 'SURFACE';
}

/**
 * Kỹ năng có nằm ở mục "Kỹ năng" của CV không. Bản LEXICAL ghi riêng `listedInSkillsSection` (F-05) vì `source`
 * của nó là nơi có bằng chứng mạnh nhất; bản AI / hồ sơ cũ không có trường này → dựa vào `source`.
 */
export function isInSkillsSection(skill: { source: string; listedInSkillsSection?: boolean | null }): boolean {
  return skill.listedInSkillsSection ?? skill.source === 'SKILL_SECTION';
}

function locationsFor(skillIds: Set<string>, cv: GapCvContext): GapLocation[] {
  const locations: GapLocation[] = [];
  cv.experiences.forEach((e, index) => {
    if (e.skillIds.some((id) => skillIds.has(id))) locations.push({ kind: 'EXPERIENCE', index, title: e.title });
  });
  cv.projects.forEach((p, index) => {
    if (p.skillIds.some((id) => skillIds.has(id))) locations.push({ kind: 'PROJECT', index, title: p.title });
  });
  if (cv.skills.some((s) => isInSkillsSection(s) && skillIds.has(s.skillId))) {
    locations.push({ kind: 'SKILL_SECTION', index: 0, title: 'Kỹ năng' });
  }
  return locations;
}

/**
 * Engine input as if the requirement were fully evidenced in the CV.
 * FITJ-3: phán quyết cũ của người phán cho yêu cầu này bị bỏ (nó chấm CV TRƯỚC khi sửa), công thức tính lại trên kỹ năng
 * giả định đã có; các yêu cầu khác giữ phán quyết.
 */
export function withRequirementFixed(
  input: FitEngineInput,
  requirementId: string,
  targetSkillId: string | null
): FitEngineInput {
  const requirement = input.requirements.find((r) => r.id === requirementId);
  if (!requirement) return input;

  if (requirement.skillIds.length === 0 || !targetSkillId) {
    return {
      ...input,
      requirements: input.requirements.map((r) =>
        r.id === requirementId ? { ...r, presetMatch: 1, presetReasonCode: 'MATCHED', judged: null } : r
      ),
    };
  }
  const requirements = requirement.judged
    ? input.requirements.map((r) => (r.id === requirementId ? { ...r, judged: null } : r))
    : input.requirements;

  const asOfYear = input.asOfYear ?? new Date().getFullYear();
  const existingYears = input.cvSkills
    .filter((s) => s.skillId === targetSkillId)
    .reduce<number | null>((max, s) => (s.yearsUsed !== null && (max === null || s.yearsUsed > max) ? s.yearsUsed : max), null);
  const fixedSkill: FitEngineSkill = {
    skillId: targetSkillId,
    evidence: 'EXPLICIT',
    yearsUsed: Math.max(existingYears ?? 0, requirement.minYears ?? 0) || existingYears,
    lastUsedYear: asOfYear,
    strength: 1,
  };
  return { ...input, requirements, cvSkills: [...input.cvSkills, fixedSkill] };
}

export function classifyGaps(params: ClassifyGapsParams): GapAction[] {
  const { engineInput, result, cv } = params;
  const confirmations = params.confirmations ?? {};
  const requirementById = new Map(params.requirements.map((r) => [r.id, r]));
  const actions: GapAction[] = [];

  const project = (requirementId: string, targetSkillId: string | null) => {
    const projected = compute(withRequirementFixed(engineInput, requirementId, targetSkillId));
    return {
      estimatedGain: Math.max(0, projected.score - result.score),
      projectedScore: Math.max(projected.score, result.score),
      projectedBand: projected.score >= result.score ? projected.band : result.band,
    };
  };

  for (const item of result.breakdown) {
    if (item.status === 'MET') continue;
    const requirement = requirementById.get(item.requirementId);
    if (!requirement) continue;

    const confirmation = confirmations[item.requirementId] ?? null;
    const matched = item.matchedSkillId;
    // FITAND-1: yêu cầu "và" chỉ sẵn kỹ năng yếu nhất (targetSkillId); "hoặc" giữ cách cũ.
    const matchedAncestors = (matched && engineInput.skillGraph[matched]?.ancestors) || [];
    const targetSkillId =
      item.targetSkillId ??
      (matched && requirement.skillIds.includes(matched)
        ? matched
        : (requirement.skillIds.find((id) => matchedAncestors.includes(id)) ?? requirement.skillIds[0] ?? null));
    const cvIsNarrower = targetSkillId !== null && matchedAncestors.includes(targetSkillId);
    const skillIdsForLocation = new Set([...requirement.skillIds, ...(matched ? [matched] : [])]);

    actions.push({
      requirementId: item.requirementId,
      type: actionTypeFor(item, confirmation, cvIsNarrower),
      necessity: requirement.necessity,
      reasonCode: item.reasonCode,
      targetSkillId,
      matchedSkillId: matched,
      locations: locationsFor(skillIdsForLocation, cv),
      ...project(item.requirementId, targetSkillId),
      confirmation,
    });
  }

  // QUANTIFY: experiences that carry a MUST skill but state no measurable result. FitEngine does not
  // score this, so the gain is 0 — it is a quality fix for the human reader / interviewer.
  let quantifyCount = 0;
  for (const requirement of params.requirements) {
    if (quantifyCount >= MAX_QUANTIFY_ACTIONS) break;
    if (requirement.necessity !== 'MUST' || requirement.skillIds.length === 0) continue;
    const skillIds = new Set(requirement.skillIds);
    const locations: GapLocation[] = [];
    cv.experiences.forEach((e, index) => {
      if (!e.hasQuantifiedImpact && e.skillIds.some((id) => skillIds.has(id))) {
        locations.push({ kind: 'EXPERIENCE', index, title: e.title });
      }
    });
    if (locations.length === 0) continue;
    quantifyCount += 1;
    actions.push({
      requirementId: requirement.id,
      type: 'QUANTIFY',
      necessity: requirement.necessity,
      reasonCode: 'UNQUANTIFIED_IMPACT',
      targetSkillId: requirement.skillIds[0],
      matchedSkillId: null,
      locations,
      estimatedGain: 0,
      projectedScore: result.score,
      projectedBand: result.band,
      confirmation: null,
    });
  }

  return actions.sort(
    (a, b) =>
      Number(a.type === 'QUANTIFY') - Number(b.type === 'QUANTIFY') ||
      b.estimatedGain - a.estimatedGain ||
      NECESSITY_RANK[a.necessity] - NECESSITY_RANK[b.necessity] ||
      a.requirementId.localeCompare(b.requirementId)
  );
}
