// Tác dụng: So sánh 2 FitAssessment (trước/sau).
// Before/after view between two FitAssessments of the same JD (e.g. CV v1 vs the edited CV v2). Pure.
import { FitBand, RequirementStatus } from './FitEngine';

interface ComparableAssessment {
  _id: unknown;
  score: number;
  band: FitBand;
  mustCoverage: number;
  niceCoverage: number;
  computedAt: Date;
  breakdown: { requirementId: string; status: RequirementStatus; matchStrength: number }[];
}

export type RequirementChangeKind = 'IMPROVED' | 'REGRESSED' | 'UNCHANGED';

export interface RequirementChange {
  requirementId: string;
  label: string;
  before: { status: RequirementStatus; matchStrength: number } | null;
  after: { status: RequirementStatus; matchStrength: number } | null;
  change: RequirementChangeKind;
}

export interface AssessmentComparison {
  previousAssessmentId: string;
  previousComputedAt: Date;
  scoreBefore: number;
  scoreAfter: number;
  scoreDelta: number;
  bandBefore: FitBand;
  bandAfter: FitBand;
  mustCoverageBefore: number;
  mustCoverageAfter: number;
  improvedCount: number;
  regressedCount: number;
  items: RequirementChange[];
}

const STATUS_RANK: Record<RequirementStatus, number> = {
  MISSING: 0,
  UNVERIFIABLE: 0,
  WEAK_EVIDENCE: 1,
  PARTIAL: 2,
  MET: 3,
};
const EPSILON = 0.01;

function changeOf(before: RequirementChange['before'], after: RequirementChange['after']): RequirementChangeKind {
  if (!before || !after) return 'UNCHANGED';
  const delta = after.matchStrength - before.matchStrength;
  if (delta > EPSILON) return 'IMPROVED';
  if (delta < -EPSILON) return 'REGRESSED';
  const rankDelta = STATUS_RANK[after.status] - STATUS_RANK[before.status];
  return rankDelta > 0 ? 'IMPROVED' : rankDelta < 0 ? 'REGRESSED' : 'UNCHANGED';
}

export function compareAssessments(
  previous: ComparableAssessment,
  current: ComparableAssessment,
  labels: Map<string, string>
): AssessmentComparison {
  const beforeById = new Map(previous.breakdown.map((b) => [b.requirementId, b]));
  const afterById = new Map(current.breakdown.map((b) => [b.requirementId, b]));
  const ids = [...new Set([...current.breakdown.map((b) => b.requirementId), ...previous.breakdown.map((b) => b.requirementId)])];

  const items: RequirementChange[] = ids.map((requirementId) => {
    const b = beforeById.get(requirementId);
    const a = afterById.get(requirementId);
    const before = b ? { status: b.status, matchStrength: b.matchStrength } : null;
    const after = a ? { status: a.status, matchStrength: a.matchStrength } : null;
    return { requirementId, label: labels.get(requirementId) ?? requirementId, before, after, change: changeOf(before, after) };
  });

  const order: Record<RequirementChangeKind, number> = { IMPROVED: 0, REGRESSED: 1, UNCHANGED: 2 };
  items.sort((x, y) => order[x.change] - order[y.change] || x.requirementId.localeCompare(y.requirementId));

  return {
    previousAssessmentId: String(previous._id),
    previousComputedAt: previous.computedAt,
    scoreBefore: previous.score,
    scoreAfter: current.score,
    scoreDelta: current.score - previous.score,
    bandBefore: previous.band,
    bandAfter: current.band,
    mustCoverageBefore: previous.mustCoverage,
    mustCoverageAfter: current.mustCoverage,
    improvedCount: items.filter((i) => i.change === 'IMPROVED').length,
    regressedCount: items.filter((i) => i.change === 'REGRESSED').length,
    items,
  };
}
