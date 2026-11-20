// Tác dụng: Chấm độ phù hợp CV↔JD thuần (không I/O, không random): điểm, band, gợi ý mode
//   TARGET/CALIBRATED/GAP_FOCUSED.
// Deterministic CV<->JD fit scoring (design doc §8.3). Pure functions only — no I/O,
// no Date.now(), no randomness — so the same input always produces the same output
// byte-for-byte. Callers (FitAssessmentService) are responsible for resolving the
// SkillNode hierarchy/related graph and Level ranks before calling compute().

export type Necessity = 'MUST' | 'NICE' | 'PLUS';
export type MatchVia = 'EXACT' | 'HIERARCHY' | 'RELATED' | 'NONE';
// UNVERIFIABLE: the CV gives no deterministic way to check the requirement (soft skills, a tech term
// outside the taxonomy, LEXICAL-mode CV without language/education data). It is excluded from coverage
// and from the blocker check instead of being scored as 0 — the report asks the user to confirm it.
export type RequirementStatus = 'MET' | 'PARTIAL' | 'WEAK_EVIDENCE' | 'MISSING' | 'UNVERIFIABLE';
export type FitBand = 'STRONG' | 'MODERATE' | 'STRETCH' | 'MISMATCH';
export type RecommendedMode = 'TARGET' | 'CALIBRATED' | 'GAP_FOCUSED';

export interface FitEngineSkill {
  skillId: string;
  evidence: 'EXPLICIT' | 'INFERRED';
  yearsUsed: number | null;
  lastUsedYear: number | null;
  strength: number;
}

export interface FitEngineRequirement {
  id: string;
  skillIds: string[];
  necessity: Necessity;
  minYears: number | null;
  weight: number;
  /**
   * Only used when skillIds is empty (language, education, overall experience, unmapped tech): the
   * caller's deterministic match 0..1 (RequirementEvidenceMatcher), or null/undefined = UNVERIFIABLE.
   */
  presetMatch?: number | null;
  presetReasonCode?: string;
}

// ancestors: every skillId reachable by walking parentId upward (not including self).
// relatedIds: SkillNode.relatedIds, already symmetric.
export interface SkillGraphEntry {
  ancestors: string[];
  relatedIds: string[];
}

export type SkillGraph = Record<string, SkillGraphEntry>;

export interface FitPolicyInput {
  groupWeights: { must: number; nice: number; domain: number };
  matchStrength: { EXACT: number; HIERARCHY: number; RELATED: number };
  recencyFactor: { withinYears1: number; withinYears3: number; older: number; unknown: number };
  evidenceFactor: { EXPLICIT: number; INFERRED: number };
  seniorityFactor: { atOrAbove: number; below1: number; below2OrMore: number };
  bands: { STRONG: number; MODERATE: number; STRETCH: number };
  blockerWeightThreshold: number;
  /** Max points PLUS requirements can add on top of the score; a missing PLUS never lowers it. */
  plusBonusMax?: number;
}

export const DEFAULT_PLUS_BONUS_MAX = 5;
/** Below this share of clearly-met MUST requirements the report recommends GAP_FOCUSED practice. */
export const MIN_MET_MUST_RATIO_FOR_TARGET = 0.5;

export interface FitEngineInput {
  cvSkills: FitEngineSkill[];
  requirements: FitEngineRequirement[];
  skillGraph: SkillGraph;
  policy: FitPolicyInput;
  /** rank(cv.seniorityGuess) - rank(jd.levelId); null when either side is unknown. */
  seniorityDelta: number | null;
  /** 1 = CV has matching domain experience, 0.5 = adjacent, 0 = no match, null = JD has no domain → neutral. */
  domainMatch: number | null;
  /** Reference year for recency; defaults to the current year. Exposed for deterministic tests. */
  asOfYear?: number;
}

export interface FitBreakdownItem {
  requirementId: string;
  status: RequirementStatus;
  matchedSkillId: string | null;
  matchVia: MatchVia;
  matchStrength: number;
  contribution: number;
  reasonCode: string;
}

export interface FitEngineResult {
  score: number;
  band: FitBand;
  mustCoverage: number;
  niceCoverage: number;
  /** Weighted coverage of PLUS requirements, null when the JD has none. */
  plusCoverage: number | null;
  domainMatch: number;
  seniorityFactor: number;
  hasBlocker: boolean;
  breakdown: FitBreakdownItem[];
  recommendedMode: RecommendedMode;
}

function classifyMatchVia(requirementSkillIds: string[], candidateSkillId: string, graph: SkillGraph): MatchVia {
  if (requirementSkillIds.includes(candidateSkillId)) return 'EXACT';

  const candidateEntry = graph[candidateSkillId];
  const candidateAncestors = new Set(candidateEntry?.ancestors ?? []);
  const candidateRelated = new Set(candidateEntry?.relatedIds ?? []);

  for (const reqSkillId of requirementSkillIds) {
    if (candidateAncestors.has(reqSkillId)) return 'HIERARCHY';
    const reqAncestors = graph[reqSkillId]?.ancestors ?? [];
    if (reqAncestors.includes(candidateSkillId)) return 'HIERARCHY';
    if (candidateRelated.has(reqSkillId)) return 'RELATED';
  }

  return 'NONE';
}

function yearsFit(yearsUsed: number | null, minYears: number | null): number {
  if (minYears === null || minYears === undefined) return 1;
  if (yearsUsed === null || yearsUsed === undefined) return 0.6;
  return Math.min(1, Math.max(0, yearsUsed / minYears));
}

function recencyFactor(lastUsedYear: number | null, asOfYear: number, policy: FitPolicyInput['recencyFactor']): number {
  if (lastUsedYear === null || lastUsedYear === undefined) return policy.unknown;
  const age = asOfYear - lastUsedYear;
  if (age <= 1) return policy.withinYears1;
  if (age <= 3) return policy.withinYears3;
  return policy.older;
}

function statusFor(m: number): RequirementStatus {
  if (m >= 0.8) return 'MET';
  if (m >= 0.5) return 'PARTIAL';
  if (m > 0) return 'WEAK_EVIDENCE';
  return 'MISSING';
}

function reasonCodeFor(
  matchVia: MatchVia,
  matched: FitEngineSkill | null,
  requirement: FitEngineRequirement,
  asOfYear: number
): string {
  if (matchVia === 'NONE' || !matched) return 'NOT_FOUND';
  if (requirement.minYears !== null && matched.yearsUsed !== null && matched.yearsUsed < requirement.minYears) {
    return 'YEARS_SHORT';
  }
  if (matchVia === 'RELATED') return 'RELATED_ONLY';
  if (matched.lastUsedYear !== null && asOfYear - matched.lastUsedYear > 3) return 'STALE_SKILL';
  if (matched.strength < 0.4) return 'ONLY_LISTED_NOT_USED';
  return 'MATCHED';
}

function seniorityFactorFor(delta: number | null, policy: FitPolicyInput['seniorityFactor']): number {
  if (delta === null) return policy.atOrAbove;
  if (delta >= 0) return policy.atOrAbove;
  if (delta === -1) return policy.below1;
  return policy.below2OrMore;
}

function weightedCoverage(items: { weight: number; m: number }[]): number {
  if (items.length === 0) return 1;
  const totalWeight = items.reduce((sum, i) => sum + i.weight, 0);
  if (totalWeight === 0) return 1;
  const weightedSum = items.reduce((sum, i) => sum + i.weight * i.m, 0);
  return weightedSum / totalWeight;
}

function downgradeBand(band: FitBand): FitBand {
  const order: FitBand[] = ['STRONG', 'MODERATE', 'STRETCH', 'MISMATCH'];
  const index = order.indexOf(band);
  return order[Math.min(index + 1, order.length - 1)];
}

export function compute(input: FitEngineInput): FitEngineResult {
  const asOfYear = input.asOfYear ?? new Date().getFullYear();
  const { policy } = input;

  const breakdown: FitBreakdownItem[] = [];
  const mustItems: { weight: number; m: number }[] = [];
  const niceItems: { weight: number; m: number }[] = [];
  const plusItems: { weight: number; m: number }[] = [];
  const itemsFor = { MUST: mustItems, NICE: niceItems, PLUS: plusItems };

  for (const requirement of input.requirements) {
    if (requirement.skillIds.length === 0) {
      const preset = requirement.presetMatch;
      if (preset === null || preset === undefined) {
        breakdown.push({
          requirementId: requirement.id,
          status: 'UNVERIFIABLE',
          matchedSkillId: null,
          matchVia: 'NONE',
          matchStrength: 0,
          contribution: 0,
          reasonCode: requirement.presetReasonCode ?? 'UNVERIFIABLE',
        });
        continue;
      }
      const m = Math.min(1, Math.max(0, preset));
      breakdown.push({
        requirementId: requirement.id,
        status: statusFor(m),
        matchedSkillId: null,
        matchVia: 'NONE',
        matchStrength: m,
        contribution: requirement.weight * m,
        reasonCode: requirement.presetReasonCode ?? (m > 0 ? 'MATCHED' : 'NOT_FOUND'),
      });
      itemsFor[requirement.necessity].push({ weight: requirement.weight, m });
      continue;
    }

    let best: { skill: FitEngineSkill; matchVia: MatchVia; m: number } | null = null;

    for (const skill of input.cvSkills) {
      const matchVia = classifyMatchVia(requirement.skillIds, skill.skillId, input.skillGraph);
      if (matchVia === 'NONE') continue;

      const base = policy.matchStrength[matchVia];
      const m =
        base *
        policy.evidenceFactor[skill.evidence] *
        recencyFactor(skill.lastUsedYear, asOfYear, policy.recencyFactor) *
        yearsFit(skill.yearsUsed, requirement.minYears) *
        (0.5 + 0.5 * skill.strength);

      if (!best || m > best.m) {
        best = { skill, matchVia, m };
      }
    }

    const m = best?.m ?? 0;
    const matchVia = best?.matchVia ?? 'NONE';
    const status = statusFor(m);
    const reasonCode = reasonCodeFor(matchVia, best?.skill ?? null, requirement, asOfYear);
    const contribution = requirement.weight * m;

    breakdown.push({
      requirementId: requirement.id,
      status,
      matchedSkillId: best?.skill.skillId ?? null,
      matchVia,
      matchStrength: m,
      contribution,
      reasonCode,
    });

    itemsFor[requirement.necessity].push({ weight: requirement.weight, m });
  }

  const mustCoverage = weightedCoverage(mustItems);
  const niceCoverage = weightedCoverage(niceItems);
  const plusCoverage = plusItems.length > 0 ? weightedCoverage(plusItems) : null;
  const domainMatch = input.domainMatch ?? 1;
  const seniorityFactorValue = seniorityFactorFor(input.seniorityDelta, policy.seniorityFactor);

  const raw =
    policy.groupWeights.must * mustCoverage +
    policy.groupWeights.nice * niceCoverage +
    policy.groupWeights.domain * domainMatch;

  const plusBonus = (policy.plusBonusMax ?? DEFAULT_PLUS_BONUS_MAX) * (plusCoverage ?? 0);
  const score = Math.min(100, Math.round(100 * raw * seniorityFactorValue + plusBonus));

  const hasBlocker = input.requirements.some((r) => {
    if (r.necessity !== 'MUST' || r.weight < policy.blockerWeightThreshold) return false;
    const item = breakdown.find((b) => b.requirementId === r.id);
    return item?.status === 'MISSING' && item.matchStrength === 0;
  });

  let band: FitBand;
  if (score >= policy.bands.STRONG) band = 'STRONG';
  else if (score >= policy.bands.MODERATE) band = 'MODERATE';
  else if (score >= policy.bands.STRETCH) band = 'STRETCH';
  else band = 'MISMATCH';

  if (hasBlocker) band = downgradeBand(band);

  // A good band can still hide most MUST requirements being only partially shown; then practising the
  // gaps is more useful than a straight JD interview. UNVERIFIABLE items (soft skills) are left out.
  const verifiableMust = breakdown.filter(
    (b) => b.status !== 'UNVERIFIABLE' && input.requirements.find((r) => r.id === b.requirementId)?.necessity === 'MUST'
  );
  const metMustRatio =
    verifiableMust.length > 0 ? verifiableMust.filter((b) => b.status === 'MET').length / verifiableMust.length : 1;

  const recommendedMode: RecommendedMode =
    band === 'MISMATCH'
      ? 'CALIBRATED'
      : band === 'STRETCH' || metMustRatio < MIN_MET_MUST_RATIO_FOR_TARGET
        ? 'GAP_FOCUSED'
        : 'TARGET';

  return {
    score,
    band,
    mustCoverage,
    niceCoverage,
    plusCoverage,
    domainMatch,
    seniorityFactor: seniorityFactorValue,
    hasBlocker,
    breakdown,
    recommendedMode,
  };
}

export const LEVEL_RANK: Record<string, number> = {
  FRESHER: 0,
  JUNIOR: 1,
  MIDDLE: 2,
  SENIOR: 3,
  LEAD: 4,
  MANAGER: 5,
};
