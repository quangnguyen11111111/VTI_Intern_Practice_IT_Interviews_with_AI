// Tác dụng: Hằng số và hàm thuần (không I/O) dùng chung khi chọn câu hỏi: nhãn ngữ cảnh song ngữ,
//   blueprint mặc định và co giãn blueprint về QUESTION_COUNT, chuyển câu trong kho sang ứng viên của
//   engine, độ khó trung bình, kiểm tra độ phủ công nghệ.
import mongoose from 'mongoose';
import { IInterviewBlueprint } from '../../models/interview-blueprint.model';
import { IQuestionBankItem, QuestionBankItemType } from '../../models/question-bank-item.model';
import { SelectionResult, SelectionWarning } from './types';
import { EngineCandidate, SlotSpec } from './SelectionEngine';

export const HEX24 = /^[a-f0-9]{24}$/i;
export const AI_OPERATION = 'GENERATE_QUESTIONS';

export const NECESSITY_RANK = { MUST: 0, NICE: 1, PLUS: 2 } as const;
export const PRIORITY_ORDER = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;
export const SCENARIO_TYPES: QuestionBankItemType[] = ['SCENARIO', 'SYSTEM_DESIGN'];
const LABEL_MAX = 80;

export function shortLabel(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > LABEL_MAX ? `${clean.slice(0, LABEL_MAX - 1)}…` : clean;
}

export function jdRequirementLabel(rawLabel: string): { en: string; vi: string } {
  return { en: shortLabel(`JD requirement: ${rawLabel}`), vi: shortLabel(`Yêu cầu JD: ${rawLabel}`) };
}

export function projectLabel(name: string): { en: string; vi: string } {
  return { en: shortLabel(`Project: ${name}`), vi: shortLabel(`Dự án: ${name}`) };
}

export function asObjectIdOrUndefined(value: string | undefined | null): string | undefined {
  return value && HEX24.test(value) ? value : undefined;
}

export function defaultBlueprint(questionCount: number): Pick<
  IInterviewBlueprint,
  'questionCount' | 'difficultyMatrix' | 'typeQuota' | 'minTechCoverage' | 'recencyCooldownSessions' | 'probeBudget' | 'questionMix'
> {
  const base = Math.floor(questionCount / 3);
  const remainder = questionCount - base * 3;
  return {
    questionCount,
    difficultyMatrix: {
      1: 0,
      2: base + (remainder > 0 ? 1 : 0),
      3: base + (remainder > 1 ? 1 : 0),
      4: base,
      5: 0,
    } as IInterviewBlueprint['difficultyMatrix'],
    typeQuota: {},
    minTechCoverage: 0,
    recencyCooldownSessions: 3,
    probeBudget: questionCount,
    questionMix: null,
  };
}

export type BlueprintShape = ReturnType<typeof defaultBlueprint>;

// Cham diem/submit bat buoc dung QUESTION_COUNT cau, nen blueprint co questionCount khac (vd seed 8 cau)
// duoc co gian ty le difficultyMatrix/typeQuota ve dung QUESTION_COUNT (lam tron theo phan du lon nhat).
export function fitBlueprintToQuestionCount(blueprint: BlueprintShape, questionCount: number): BlueprintShape {
  if (blueprint.questionCount === questionCount) return blueprint;
  const scale = <K extends string | number>(counts: Partial<Record<K, number>>): Partial<Record<K, number>> => {
    const entries = Object.entries(counts) as [K, number][];
    const total = entries.reduce((sum, [, c]) => sum + (c ?? 0), 0);
    if (total === 0) return {};
    const target = Math.min(questionCount, Math.round((total / blueprint.questionCount) * questionCount));
    const raw = entries.map(([key, c]) => ({ key, exact: ((c ?? 0) / total) * target }));
    const result = new Map(raw.map((r) => [r.key, Math.floor(r.exact)]));
    let allocated = [...result.values()].reduce((a, b) => a + b, 0);
    for (const r of [...raw].sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
      if (allocated >= target) break;
      result.set(r.key, (result.get(r.key) ?? 0) + 1);
      allocated += 1;
    }
    return Object.fromEntries(result) as Partial<Record<K, number>>;
  };
  return {
    ...blueprint,
    questionCount,
    difficultyMatrix: scale(blueprint.difficultyMatrix as unknown as Record<number, number>) as unknown as IInterviewBlueprint['difficultyMatrix'],
    typeQuota: scale(blueprint.typeQuota as Record<string, number>) as IInterviewBlueprint['typeQuota'],
  };
}

export function toEngineCandidate(item: IQuestionBankItem): EngineCandidate {
  return {
    bankItemId: (item._id as mongoose.Types.ObjectId).toString(),
    technologyIds: item.technologyIds.map((id) => id.toString()),
    skillIds: item.skillIds.map((id) => id.toString()),
    difficulty: item.difficulty,
    type: item.type,
    content: item.content,
    expectedKeyPoints: item.expectedKeyPoints.map((kp) => ({
      id: kp.id,
      label: kp.label,
      weight: kp.weight,
      required: kp.required,
      aliases: kp.aliases,
      misconceptions: kp.misconceptions ?? [],
      skillId: kp.skillId ? kp.skillId.toString() : null,
    })),
    stats: {
      timesAsked: item.stats.timesAsked,
      discriminationIndex: item.stats.discriminationIndex,
      pValue: item.stats.pValue,
    },
  };
}

export function averageDifficulty(slots: SlotSpec[]): number {
  if (slots.length === 0) return 3;
  return Math.round(slots.reduce((sum, s) => sum + s.targetDifficulty, 0) / slots.length);
}

// Canh bao admin khi cac cau da chon phu duoi minTechCoverage cong nghe nguoi dung yeu cau.
export function checkTechCoverage(
  picks: SelectionResult['questions'],
  baseCandidates: EngineCandidate[],
  requestedTechnologyIds: string[],
  minTechCoverage: number,
  warnings: SelectionWarning[]
): void {
  if (requestedTechnologyIds.length === 0 || minTechCoverage <= 0) return;
  const byBankItemId = new Map(baseCandidates.map((c) => [c.bankItemId, c]));
  const covered = new Set<string>();
  for (const pick of picks) {
    if (!pick.bankItemId) continue;
    const candidate = byBankItemId.get(pick.bankItemId);
    candidate?.technologyIds.forEach((id) => covered.add(id));
  }
  const coverage = requestedTechnologyIds.filter((id) => covered.has(id)).length / requestedTechnologyIds.length;
  if (coverage < minTechCoverage) {
    warnings.push({
      code: 'SELECTION_TECH_COVERAGE_BELOW_TARGET',
      message: `Độ phủ công nghệ đạt ${(coverage * 100).toFixed(0)}%, dưới mục tiêu ${(minTechCoverage * 100).toFixed(0)}%.`,
      audience: 'ADMIN',
    });
  }
}
