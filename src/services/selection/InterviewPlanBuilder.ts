// Tác dụng: Kế hoạch 5 giai đoạn khi có JD+CV: OPENING → CV_DEEP_DIVE → JD_TECHNICAL ×2 → SCENARIO
//   (hàm thuần).
import { InterviewPracticeMode } from '../../domain/interview/types';
import { QuestionBankItemType } from '../../models/question-bank-item.model';
import { InterviewPhase, QuestionSource } from './types';

// Ke hoach phien phong van mo phong khi co JD+CV (5 cau): mo dau -> du an trong CV -> ky thuat theo JD -> tinh huong.
// Ham thuan, khong truy cap DB, de test doc lap.

export type PlanFill = 'BANK' | 'PERSONALIZED';

export interface PlannedSlot {
  index: number;
  phase: InterviewPhase;
  fill: PlanFill;
  targetSource?: QuestionSource;
  targetDifficulty: number;
  // Loai cau uu tien khi lay tu kho (khong bat buoc).
  preferredTypes?: QuestionBankItemType[];
}

export interface PlanContext {
  mode: InterviewPracticeMode;
  questionCount: number;
  // Do kho nen 1-5 (theo trinh do JD, hoac trinh do CV voi CALIBRATED).
  baseDifficulty: number;
  // CV co du an/kinh nghiem de dao sau.
  hasCvMaterial: boolean;
  // Co ky nang JD ma CV chua the hien (de hoi PROBE_GAP).
  hasGapSkills: boolean;
}

const SENIORITY_DIFFICULTY: Record<string, number> = {
  INTERN: 2,
  FRESHER: 2,
  JUNIOR: 2,
  MIDDLE: 3,
  SENIOR: 4,
  LEAD: 4,
  MANAGER: 4,
};

export function difficultyForSeniority(seniority: string | null | undefined): number | null {
  if (!seniority) return null;
  return SENIORITY_DIFFICULTY[seniority.toUpperCase()] ?? null;
}

function clampDifficulty(value: number): number {
  return Math.max(1, Math.min(5, Math.round(value)));
}

const SCENARIO_TYPES: QuestionBankItemType[] = ['SCENARIO', 'SYSTEM_DESIGN'];
const TECH_TYPES: QuestionBankItemType[] = ['PRACTICAL', 'THEORY', 'DEBUG'];

export function buildInterviewPlan(context: PlanContext): PlannedSlot[] {
  const base = clampDifficulty(context.baseDifficulty);
  const gapOr = (fallback: QuestionSource): QuestionSource => (context.hasGapSkills ? 'PROBE_GAP' : fallback);

  type Draft = Omit<PlannedSlot, 'index'>;
  const opening: Draft = { phase: 'OPENING', fill: 'PERSONALIZED', targetDifficulty: clampDifficulty(base - 1) };
  const cvDeepDive: Draft = context.hasCvMaterial
    ? { phase: 'CV_DEEP_DIVE', fill: 'PERSONALIZED', targetSource: 'CV_GROUNDED', targetDifficulty: base }
    : { phase: 'JD_TECHNICAL', fill: 'BANK', targetSource: 'VERIFY_CLAIMED', targetDifficulty: base, preferredTypes: TECH_TYPES };
  const tech = (source: QuestionSource, difficulty: number): Draft => ({
    phase: 'JD_TECHNICAL',
    fill: 'BANK',
    targetSource: source,
    targetDifficulty: clampDifficulty(difficulty),
    preferredTypes: TECH_TYPES,
  });
  const scenarioPersonalized: Draft = {
    phase: 'SCENARIO',
    fill: 'PERSONALIZED',
    targetSource: 'PROBE_GAP',
    targetDifficulty: clampDifficulty(base + 1),
  };

  let drafts: Draft[];
  switch (context.mode) {
    case 'GAP_FOCUSED':
      drafts = [
        opening,
        cvDeepDive,
        tech(gapOr('VERIFY_CLAIMED'), base),
        tech(gapOr('VERIFY_CLAIMED'), base + 1),
        {
          phase: 'SCENARIO',
          fill: 'BANK',
          targetSource: gapOr('VERIFY_CLAIMED'),
          targetDifficulty: clampDifficulty(base + 1),
          preferredTypes: SCENARIO_TYPES,
        },
      ];
      break;
    case 'CALIBRATED':
      drafts = [opening, cvDeepDive, tech('VERIFY_CLAIMED', base), tech('VERIFY_CLAIMED', base), { ...scenarioPersonalized, targetDifficulty: base }];
      break;
    case 'TARGET':
    default:
      drafts = [opening, cvDeepDive, tech('VERIFY_CLAIMED', base), tech(gapOr('VERIFY_CLAIMED'), base + 1), scenarioPersonalized];
      break;
  }

  // QUESTION_COUNT hien la 5; neu khac thi cat bot / chen them cau ky thuat truoc cau tinh huong.
  while (drafts.length < context.questionCount) drafts.splice(drafts.length - 1, 0, tech(gapOr('VERIFY_CLAIMED'), base));
  drafts = drafts.slice(0, context.questionCount);
  return drafts.map((draft, index) => ({ ...draft, index }));
}
