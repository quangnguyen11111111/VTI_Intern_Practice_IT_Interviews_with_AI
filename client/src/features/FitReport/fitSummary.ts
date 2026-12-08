// Tác dụng: Gom yêu cầu JD thành nhóm hiển thị, chọn tối đa 3 gap nên sửa trước.
import type {
  FitAssessment,
  FitBreakdownStatus,
  IFitBreakdownItem,
  IGapAction,
  IJobRequirement,
  JobRequirementProfile,
  NecessityLevel,
} from '../../types/intake';
import { getLanguage, type Lang } from '../../i18n/languageStore';
import { translate, type MessageKey } from '../../i18n/translate';

/** How a requirement reads to the candidate: a CV-writing problem is not the same as a real skill gap. */
export type RequirementGroup = 'MET' | 'NOT_SHOWN' | 'MISSING' | 'INTERVIEW_CHECK';

export const GROUP_OF_STATUS: Record<FitBreakdownStatus, RequirementGroup> = {
  MET: 'MET',
  PARTIAL: 'NOT_SHOWN',
  WEAK_EVIDENCE: 'NOT_SHOWN',
  MISSING: 'MISSING',
  UNVERIFIABLE: 'INTERVIEW_CHECK',
};

// F-13: labelKey la key tu dien, noi hien thi goi t(labelKey).
export const GROUP_LABEL: Record<RequirementGroup, { labelKey: MessageKey; icon: string; className: string }> = {
  MET: { labelKey: 'fit.group.MET', icon: '✓', className: 'bg-emerald-500/15 text-emerald-700 border-emerald-400/40' },
  NOT_SHOWN: { labelKey: 'fit.group.NOT_SHOWN', icon: '✎', className: 'bg-amber-500/15 text-amber-700 border-amber-400/40' },
  MISSING: { labelKey: 'fit.group.MISSING', icon: '!', className: 'bg-rose-500/15 text-rose-700 border-rose-400/40' },
  INTERVIEW_CHECK: { labelKey: 'fit.group.INTERVIEW_CHECK', icon: '?', className: 'bg-surface-3 text-fg-muted border-line' },
};

export interface RequirementRow {
  requirement: Pick<IJobRequirement, 'id' | 'rawLabel' | 'necessity'>;
  item: IFitBreakdownItem;
  group: RequirementGroup;
}

export interface FitSummary {
  rows: RequirementRow[];
  counts: Record<RequirementGroup, number>;
  must: Record<RequirementGroup, number> & { verifiable: number };
  verdict: string;
  /** Up to 3 gaps worth fixing first, highest score gain first. */
  topActions: IGapAction[];
  bestGain: number;
  /** Requirements the interview will probe (not clearly met). */
  interviewTopics: RequirementRow[];
}

const NECESSITY_RANK: Record<NecessityLevel, number> = { MUST: 0, NICE: 1, PLUS: 2 };
const emptyCounts = (): Record<RequirementGroup, number> => ({ MET: 0, NOT_SHOWN: 0, MISSING: 0, INTERVIEW_CHECK: 0 });

export function buildFitSummary(
  assessment: FitAssessment,
  jobProfile: JobRequirementProfile | null,
  lang: Lang = getLanguage()
): FitSummary {
  const requirementById = new Map((jobProfile?.requirements ?? []).map((r) => [r.id, r]));
  const actionsByReq = new Map<string, IGapAction>();
  for (const a of assessment.gapActions ?? []) if (!actionsByReq.has(a.requirementId)) actionsByReq.set(a.requirementId, a);

  const rows: RequirementRow[] = assessment.breakdown.map((item) => {
    const requirement = requirementById.get(item.requirementId) ?? {
      id: item.requirementId,
      rawLabel: item.requirementId,
      necessity: actionsByReq.get(item.requirementId)?.necessity ?? 'NICE',
    };
    return { requirement, item, group: GROUP_OF_STATUS[item.status] };
  });
  rows.sort((a, b) => NECESSITY_RANK[a.requirement.necessity] - NECESSITY_RANK[b.requirement.necessity]);

  const counts = emptyCounts();
  const must = { ...emptyCounts(), verifiable: 0 };
  for (const row of rows) {
    counts[row.group] += 1;
    if (row.requirement.necessity === 'MUST') {
      must[row.group] += 1;
      if (row.group !== 'INTERVIEW_CHECK') must.verifiable += 1;
    }
  }

  const parts: string[] = [];
  if (must.verifiable === 0 || (must.NOT_SHOWN === 0 && must.MISSING === 0)) {
    parts.push(translate(lang, 'fit.verdict.allMet'));
  } else {
    parts.push(translate(lang, 'fit.verdict.metOf', { met: must.MET, total: must.verifiable }));
    if (must.NOT_SHOWN > 0) {
      parts.push(translate(lang, 'fit.verdict.notShown', { count: must.NOT_SHOWN }));
    }
    if (must.MISSING > 0) parts.push(translate(lang, 'fit.verdict.missing', { count: must.MISSING }));
  }

  const seen = new Set<string>();
  const topActions = [...(assessment.gapActions ?? [])]
    .filter((a) => a.type !== 'LEARN' && a.estimatedGain > 0)
    .sort((a, b) => b.estimatedGain - a.estimatedGain || NECESSITY_RANK[a.necessity] - NECESSITY_RANK[b.necessity])
    .filter((a) => (seen.has(a.requirementId) ? false : (seen.add(a.requirementId), true)))
    .slice(0, 3);

  return {
    rows,
    counts,
    must,
    verdict: parts.join(' '),
    topActions,
    bestGain: topActions[0]?.estimatedGain ?? 0,
    interviewTopics: rows.filter((r) => r.group !== 'MET').slice(0, 6),
  };
}
