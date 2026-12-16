// Tác dụng: Thực nghiệm P6-B: ba chiến lược chọn câu hỏi `selectionStrategy` = RANDOM | FIXED | ADAPTIVE cho một
//   buổi QUESTION_COUNT câu. ADAPTIVE gọi đúng hàm chọn câu của phỏng vấn hội thoại (không viết lại thuật toán).
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục "Thực nghiệm chọn câu hỏi")
 * ← Được gọi từ: harness.ts `runExperiment`.
 * → Gọi tới (ADAPTIVE): selection/SelectionEngine `buildSlotPlan`, `computeScoredCandidates`;
 *   selection/AdaptiveQuestionPicker `fillOneSlot`; selection/AdaptivePlanner `replan`; conversation/TurnDecider
 *   `recentScoreFor`; selection-helpers `defaultBlueprint`. Các hàm này là hàm thuần, không đọc DB.
 * RANDOM  : xáo trộn kho của vị trí, lấy QUESTION_COUNT câu đầu (không lặp trong buổi; giữa các buổi có thể lặp).
 * FIXED   : một bộ câu cố định theo vị trí, theo đúng ô độ khó của blueprint mặc định; buổi nào cũng y hệt.
 * ADAPTIVE: như phỏng vấn hội thoại (AdaptiveQuestionPicker + TurnPlanner.replan):
 *   - weaknessMatch = 1 − (điểm TB các buổi trước của kỹ năng / 10), chưa có thì 0,5 (UserSkillProfileService)
 *   - recencyPenalty = 1 − buổiTrước / 3 cho câu đã hỏi ở 3 buổi gần nhất (SelectionDataLoader.buildRecencyMap)
 *   - ngữ cảnh JD + CV: kỹ năng JD = mọi kỹ năng của vị trí; CV = kỹ năng ứng viên tự khai; kỹ năng JD mà CV không
 *     khai có fitGap 1 (như báo cáo Fit)
 *   - sau mỗi câu: độ khó các ô còn lại đổi theo AdaptivePlanner.replan với điểm TB 2 câu gần nhất (≥ 8 → +1,
 *     ≤ 4 → −1), tối đa 2 lần, lệch tối đa ±2 (TurnPlanner).
 * Khác luồng thật (ghi trong báo cáo): không có câu nối tiếp, không có tín hiệu "kỹ năng đã thể hiện" (cần văn bản
 *   câu trả lời), coverageHistory thay bằng điểm / 10.
 */
import { CuratedQuestion } from '../../seeds/question-bank-curated.data';
import { QUESTION_COUNT } from '../../domain/interview/constants';
import { buildSlotPlan, computeScoredCandidates, EngineCandidate } from '../../services/selection/SelectionEngine';
import { fillOneSlot } from '../../services/selection/AdaptiveQuestionPicker';
import { AdaptivePlanner } from '../../services/selection/AdaptivePlanner';
import { defaultBlueprint } from '../../services/selection/selection-helpers';
import { DEFAULT_PRIORITY_WEIGHTS, PriorityWeights, SelectionClassificationContext } from '../../services/selection/types';
import { recentScoreFor } from '../../services/conversation/TurnDecider';
import { hashSeed, mulberry32, SimCandidate } from './simulated-candidates';

export type SelectionStrategy = 'RANDOM' | 'FIXED' | 'ADAPTIVE';
export const STRATEGIES: SelectionStrategy[] = ['RANDOM', 'FIXED', 'ADAPTIVE'];

export interface BankQuestion {
  code: string;
  skills: string[];
  difficulty: number;
  type: CuratedQuestion['type'];
}

export interface AskedQuestion extends BankQuestion {
  session: number;
  score: number;
}

export interface SessionInput {
  bank: BankQuestion[];
  candidate: SimCandidate;
  session: number;
  // Cac cau da hoi o cac buoi truoc (cung ung vien), kem diem.
  history: AskedQuestion[];
  seed: number;
  answer: (question: BankQuestion) => number;
  questionCount?: number;
  // Chi dung cho phan tich do nhay (harness): doi trong so uu tien cua ADAPTIVE. Production luon dung mac dinh.
  weights?: PriorityWeights;
}

const COOLDOWN_SESSIONS = 3;
const MAX_DIFFICULTY_SHIFT = 2;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function toBankQuestion(question: CuratedQuestion): BankQuestion {
  return { code: question.code, skills: question.skills, difficulty: question.difficulty, type: question.type };
}

function slotDifficulties(questionCount: number): number[] {
  const blueprint = defaultBlueprint(questionCount);
  return buildSlotPlan({
    questionCount,
    difficultyMatrix: blueprint.difficultyMatrix as unknown as Record<number, number>,
    typeQuota: {},
  }).map((slot) => slot.targetDifficulty);
}

function runRandom(input: SessionInput, count: number): AskedQuestion[] {
  const rng = mulberry32(hashSeed('random', input.seed, input.candidate.id, input.session));
  const pool = [...input.bank];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((question) => ({ ...question, session: input.session, score: input.answer(question) }));
}

// Bo co dinh: moi o lay cau co do kho gan nhat (hoa thi lay ma nho hon), khong trung.
export function fixedSet(bank: BankQuestion[], count: number): BankQuestion[] {
  const chosen: BankQuestion[] = [];
  for (const target of slotDifficulties(count)) {
    const pick = bank
      .filter((q) => !chosen.includes(q))
      .sort((a, b) => Math.abs(a.difficulty - target) - Math.abs(b.difficulty - target) || a.code.localeCompare(b.code))[0];
    if (pick) chosen.push(pick);
  }
  return chosen;
}

function runFixed(input: SessionInput, count: number): AskedQuestion[] {
  return fixedSet(input.bank, count).map((question) => ({ ...question, session: input.session, score: input.answer(question) }));
}

function toEngineCandidate(question: BankQuestion): EngineCandidate {
  return {
    bankItemId: question.code,
    technologyIds: [],
    skillIds: question.skills,
    difficulty: question.difficulty,
    type: question.type,
    content: { en: question.code, vi: question.code },
    expectedKeyPoints: [],
    stats: { timesAsked: 0, discriminationIndex: 0, pValue: 0.5 },
  };
}

function classificationContext(bank: BankQuestion[], candidate: SimCandidate): SelectionClassificationContext {
  const jdSkillIds = new Set(bank.flatMap((q) => q.skills));
  return {
    jdSkillIds,
    cvSkillIds: new Set(candidate.cvSkills),
    bestRequirementBySkillId: new Map(),
    fitGapBySkillId: new Map([...jdSkillIds].filter((skill) => !candidate.cvSkills.has(skill)).map((skill) => [skill, 1])),
  };
}

function weaknessMap(history: AskedQuestion[]): Map<string, number> {
  const totals = new Map<string, { sum: number; n: number }>();
  for (const asked of history) {
    for (const skill of asked.skills) {
      const entry = totals.get(skill) ?? { sum: 0, n: 0 };
      entry.sum += asked.score;
      entry.n += 1;
      totals.set(skill, entry);
    }
  }
  return new Map([...totals.entries()].map(([skill, { sum, n }]) => [skill, 1 - clamp(sum / n / 10, 0, 1)]));
}

function recencyMap(history: AskedQuestion[], session: number): Map<string, number> {
  const map = new Map<string, number>();
  for (const asked of history) {
    const sessionsAgo = session - asked.session - 1; // buoi ngay truoc = 0 (giong SelectionDataLoader)
    if (sessionsAgo < 0 || sessionsAgo >= COOLDOWN_SESSIONS) continue;
    const penalty = clamp(1 - sessionsAgo / COOLDOWN_SESSIONS, 0, 1);
    map.set(asked.code, Math.max(map.get(asked.code) ?? 0, penalty));
  }
  return map;
}

function runAdaptive(input: SessionInput, count: number): AskedQuestion[] {
  const planner = new AdaptivePlanner();
  const ctx = classificationContext(input.bank, input.candidate);
  const weakness = weaknessMap(input.history);
  const recency = recencyMap(input.history, input.session);
  const weaknessMatchFor = (skillIds: string[]) =>
    skillIds.length ? skillIds.reduce((sum, id) => sum + (weakness.get(id) ?? 0.5), 0) / skillIds.length : 0.5;
  const byCode = new Map(input.bank.map((q) => [q.code, q]));
  const targets = slotDifficulties(count);
  const asked: AskedQuestion[] = [];
  const coverageHistory: number[] = [];
  let difficultyShift = 0;
  let replanCount = 0;

  for (let index = 0; index < targets.length; index += 1) {
    if (index > 0) {
      // TurnPlanner.replan: doi do kho cac o con lai theo 2 cau gan nhat, chi tinh luot khi thuc su doi.
      const remaining = targets.slice(index).map((target, offset) => ({ index: index + offset, targetDifficulty: clamp(target + difficultyShift, 1, 5) }));
      const replanned = planner.replan({ locked: [], remainingSlots: remaining, candidatePool: [], replanCount }, recentScoreFor(coverageHistory));
      const delta = replanned.remainingSlots[0].targetDifficulty - remaining[0].targetDifficulty;
      if (delta !== 0) {
        replanCount = replanned.replanCount;
        difficultyShift = clamp(difficultyShift + delta, -MAX_DIFFICULTY_SHIFT, MAX_DIFFICULTY_SHIFT);
      }
    }
    const pool = input.bank.filter((q) => !asked.some((a) => a.code === q.code)).map(toEngineCandidate);
    const scored = computeScoredCandidates(pool, ctx, weaknessMatchFor, (code) => recency.get(code) ?? 0, input.weights ?? DEFAULT_PRIORITY_WEIGHTS);
    const skillCounts = new Map<string, number>();
    for (const question of asked) for (const skill of question.skills) skillCounts.set(skill, (skillCounts.get(skill) ?? 0) + 1);
    const pick = fillOneSlot(
      scored,
      { index, phase: null, targetSource: null, targetDifficulty: clamp(targets[index] + difficultyShift, 1, 5), preferredTypes: [] },
      skillCounts,
      {}
    );
    if (!pick?.bankItemId) break;
    const question = byCode.get(pick.bankItemId)!;
    const score = input.answer(question);
    asked.push({ ...question, session: input.session, score });
    coverageHistory.push(score / 10);
  }
  return asked;
}

export function runSession(strategy: SelectionStrategy, input: SessionInput): AskedQuestion[] {
  const count = Math.min(input.questionCount ?? QUESTION_COUNT, input.bank.length);
  if (strategy === 'RANDOM') return runRandom(input, count);
  if (strategy === 'FIXED') return runFixed(input, count);
  return runAdaptive(input, count);
}
