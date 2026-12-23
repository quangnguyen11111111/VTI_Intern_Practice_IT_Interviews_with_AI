// Tác dụng: Chấm độ phù hợp CV↔JD thuần (không I/O, không random): điểm, band, gợi ý mode
//   TARGET/CALIBRATED/GAP_FOCUSED.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: FitAssessmentService.assess (báo cáo Fit) và TailoredCvService.projectTailoredScore (điểm ước tính CV theo JD).
 * compute() đi qua 5 bước (đánh số trong thân hàm): chấm từng yêu cầu → độ phủ từng nhóm → điểm tổng
 * → band + blocker → chế độ luyện tập gợi ý. Mọi trọng số lấy từ FitPolicy (admin sửa ở /admin/fit-policy).
 * Hàm thuần: không I/O, không Date.now (trừ mặc định asOfYear), không random → cùng đầu vào luôn ra cùng kết quả.
 */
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
  /**
   * F-05: true = kỹ năng chỉ được liệt kê (mục Kỹ năng / lời giới thiệu), không thấy dùng trong kinh nghiệm,
   * dự án, học vấn hay chứng chỉ. Không truyền = coi như có bằng chứng (giữ hành vi cũ cho test / what-if).
   */
  listedOnly?: boolean;
}

/**
 * F-05: kỹ năng chỉ được liệt kê được tính m × LISTED_ONLY_FACTOR và không vượt LISTED_ONLY_MAX_MATCH,
 * nên tối đa là WEAK_EVIDENCE (ngưỡng PARTIAL là 0,5). Nhồi tên kỹ năng vào mục Kỹ năng không còn đẩy
 * yêu cầu lên PARTIAL/MET, và không gỡ được "blocker" của yêu cầu MUST (xem bước 4).
 */
export const LISTED_ONLY_FACTOR = 0.5;
export const LISTED_ONLY_MAX_MATCH = 0.49;

/**
 * FITJ-3: mức đáp ứng một yêu cầu do người phán (LLM, FitRequirementJudge) cho, cùng thang với phiếu chấm của người
 * (FITJ-2). "Không xét được" không phải mức: khi đó không có phán quyết và yêu cầu dùng công thức.
 */
export type JudgeLevel = 'DU' | 'MOT_PHAN' | 'CHUYEN_DOI' | 'KHONG_CO';
export const JUDGE_LEVELS: readonly JudgeLevel[] = ['DU', 'MOT_PHAN', 'CHUYEN_DOI', 'KHONG_CO'];
/** Thứ bậc để lấy trung vị và so độ đồng ý: KHONG_CO < CHUYEN_DOI < MOT_PHAN < DU. */
export const JUDGE_LEVEL_RANK: Record<JudgeLevel, number> = { KHONG_CO: 0, CHUYEN_DOI: 1, MOT_PHAN: 2, DU: 3 };
/**
 * Độ khớp m của từng mức. DU = MET, MOT_PHAN = PARTIAL, CHUYEN_DOI bằng hệ số "kỹ năng liên quan" mặc định của policy
 * (0,45, WEAK_EVIDENCE: không phải blocker nhưng chưa tính là đạt). FITJ-5: policy ghi đè được (`judgeLevelMatch`), học
 * lại từ nhãn bằng script metrics:fit-learn-weights.
 */
export const JUDGE_LEVEL_MATCH: Record<JudgeLevel, number> = { DU: 1, MOT_PHAN: 0.6, CHUYEN_DOI: 0.45, KHONG_CO: 0 };

export interface FitEngineJudgment {
  level: JudgeLevel;
  /** Câu trích hợp lệ chỉ nằm ở mục Kỹ năng / phần tổng quan: tính như kỹ năng "chỉ liệt kê" (F-05). */
  listedOnly: boolean;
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
  /**
   * FITAND-1: cách gộp khi yêu cầu có nhiều kỹ năng. 'ANY' ("Redux hoặc Zustand") = kỹ năng khớp tốt nhất;
   * 'ALL' ("JavaScript và ReactJS") = trung bình độ khớp từng kỹ năng, mục báo cáo chỉ vào kỹ năng yếu nhất.
   * Không truyền = 'ANY' (hành vi cũ). Người gọi xác định bằng requirement-skill-match.ts từ câu gốc của JD.
   */
  skillMatch?: 'ANY' | 'ALL';
  /**
   * FITAND-1: kỹ năng mềm nằm trong yêu cầu 'ALL' cùng kỹ năng kỹ thuật ("Git trong làm việc nhóm", "mentoring,
   * code review"): chỉ vào trung bình khi CV có bằng chứng (m > 0), thiếu thì không kéo điểm xuống, vì CV không
   * chứng minh được việc THIẾU kỹ năng mềm (cùng nguyên tắc UNVERIFIABLE).
   */
  optionalSkillIds?: string[];
  /**
   * FITJ-3: phán quyết của người phán cho yêu cầu này. Có thì m lấy theo mức (JUDGE_LEVEL_MATCH) thay cho công thức;
   * công thức vẫn chạy để có kỹ năng khớp / matchVia cho GapClassifier và kế hoạch học. Không có = công thức như cũ.
   */
  judged?: FitEngineJudgment | null;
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
  /**
   * FITJ-5: độ phủ MUST = (1 − w) × trung bình + w × m của yêu cầu MUST YẾU NHẤT. 0 (mặc định) = trung bình như cũ.
   * Người tuyển dụng coi thiếu stack chính / thiếu năm là điểm chặn; trung bình để 3 yêu cầu dễ bù cho 1 yêu cầu cốt lõi.
   */
  mustWeakestWeight?: number;
  /** FITJ-5: 'DOWNGRADE_BAND' (mặc định) = có blocker thì hạ band một bậc; 'NONE' = band chỉ theo điểm. */
  blockerMode?: BlockerMode;
  /** FITJ-5: m của từng mức người phán; không có = JUDGE_LEVEL_MATCH. KHONG_CO luôn 0. */
  judgeLevelMatch?: { DU: number; MOT_PHAN: number; CHUYEN_DOI: number };
}

export type BlockerMode = 'DOWNGRADE_BAND' | 'NONE';
export const BLOCKER_MODES: readonly BlockerMode[] = ['DOWNGRADE_BAND', 'NONE'];

/** m của một mức người phán theo policy (FITJ-5), mặc định JUDGE_LEVEL_MATCH. */
export function judgeLevelMatchFor(level: JudgeLevel, policy: FitPolicyInput): number {
  if (level === 'KHONG_CO') return 0;
  return policy.judgeLevelMatch?.[level] ?? JUDGE_LEVEL_MATCH[level];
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
  /**
   * FITAND-1: chỉ có ở yêu cầu 'ALL': kỹ năng CỦA YÊU CẦU đang yếu nhất (cần học / làm rõ). GapClassifier và kế hoạch
   * học dùng trường này thay cho "kỹ năng khớp, hoặc kỹ năng đầu danh sách".
   */
  targetSkillId?: string;
  /** FITJ-3: mức người phán cho, khi m của yêu cầu lấy từ phán quyết. */
  judgeLevel?: JudgeLevel;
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
  if (matched.listedOnly) return 'LISTED_ONLY';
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

/** Kỹ năng CV khớp tốt nhất với một trong `skillIds` (bước 1b), hoặc null nếu không kỹ năng nào khớp. */
function bestMatch(
  skillIds: string[],
  minYears: number | null,
  input: FitEngineInput,
  asOfYear: number
): { skill: FitEngineSkill; matchVia: MatchVia; m: number } | null {
  const { policy } = input;
  let best: { skill: FitEngineSkill; matchVia: MatchVia; m: number } | null = null;
  for (const skill of input.cvSkills) {
    const matchVia = classifyMatchVia(skillIds, skill.skillId, input.skillGraph);
    if (matchVia === 'NONE') continue;

    const raw =
      policy.matchStrength[matchVia] *
      policy.evidenceFactor[skill.evidence] *
      recencyFactor(skill.lastUsedYear, asOfYear, policy.recencyFactor) *
      yearsFit(skill.yearsUsed, minYears) *
      (0.5 + 0.5 * skill.strength);
    const m = skill.listedOnly ? Math.min(raw * LISTED_ONLY_FACTOR, LISTED_ONLY_MAX_MATCH) : raw;

    if (!best || m > best.m) best = { skill, matchVia, m };
  }
  return best;
}

function downgradeBand(band: FitBand): FitBand {
  const order: FitBand[] = ['STRONG', 'MODERATE', 'STRETCH', 'MISMATCH'];
  const index = order.indexOf(band);
  return order[Math.min(index + 1, order.length - 1)];
}

export function compute(input: FitEngineInput): FitEngineResult {
  const asOfYear = input.asOfYear ?? new Date().getFullYear();

  const breakdown: FitBreakdownItem[] = [];
  const mustItems: { weight: number; m: number }[] = [];
  const niceItems: { weight: number; m: number }[] = [];
  const plusItems: { weight: number; m: number }[] = [];
  const itemsFor = { MUST: mustItems, NICE: niceItems, PLUS: plusItems };

  // Bước 1: chấm TỪNG yêu cầu của JD, ra độ khớp m ∈ [0, 1]. Công thức (formulaItem) luôn chạy; FITJ-3: yêu cầu có
  //         phán quyết của người phán thì m / trạng thái / lý do lấy theo phán quyết (applyJudgment).
  for (const requirement of input.requirements) {
    const formula = formulaItem(requirement, input, asOfYear);
    const item = requirement.judged ? applyJudgment(formula, requirement, requirement.judged, input.policy) : formula;
    breakdown.push(item);
    // UNVERIFIABLE không vào độ phủ (cũng không là blocker): báo cáo hỏi người dùng thay vì tính 0 điểm.
    if (item.status !== 'UNVERIFIABLE') itemsFor[requirement.necessity].push({ weight: requirement.weight, m: item.matchStrength });
  }

  return aggregate(input, breakdown, mustItems, niceItems, plusItems);
}

/** Lý do hiển thị khi m lấy từ phán quyết; MOT_PHAN giữ lý do cụ thể của công thức nếu có (thiếu số năm, lâu không dùng). */
function judgedReasonCode(judged: FitEngineJudgment, formulaCode: string): string {
  if (judged.level === 'KHONG_CO') return 'NOT_FOUND';
  if (judged.listedOnly) return 'LISTED_ONLY';
  if (judged.level === 'DU') return 'MATCHED';
  if (judged.level === 'CHUYEN_DOI') return 'RELATED_ONLY';
  return ['YEARS_SHORT', 'STALE_SKILL', 'YEARS_UNKNOWN'].includes(formulaCode) ? formulaCode : 'JUDGED_PARTIAL';
}

/**
 * FITJ-3: thay m của công thức bằng mức của người phán. Kỹ năng khớp, matchVia, kỹ năng yếu nhất giữ của công thức (để
 * GapClassifier biết nên hỏi / gợi ý câu cho kỹ năng nào). Câu trích chỉ ở mục Kỹ năng → luật F-05 như công thức.
 */
function applyJudgment(
  item: FitBreakdownItem,
  requirement: FitEngineRequirement,
  judged: FitEngineJudgment,
  policy: FitPolicyInput
): FitBreakdownItem {
  const base = judgeLevelMatchFor(judged.level, policy);
  const m = judged.listedOnly && base > 0 ? Math.min(base * LISTED_ONLY_FACTOR, LISTED_ONLY_MAX_MATCH) : base;
  return {
    ...item,
    status: statusFor(m),
    matchStrength: m,
    contribution: requirement.weight * m,
    reasonCode: judgedReasonCode(judged, item.reasonCode),
    judgeLevel: judged.level,
  };
}

/** Kết quả của CÔNG THỨC cho một yêu cầu (trước FITJ-3 đây là kết quả duy nhất). */
function formulaItem(requirement: FitEngineRequirement, input: FitEngineInput, asOfYear: number): FitBreakdownItem {
  // 1a. Yêu cầu không gắn kỹ năng (số năm, ngoại ngữ, bằng cấp, công nghệ ngoài cây kỹ năng): dùng presetMatch do
  //     RequirementEvidenceMatcher tính sẵn. Không có presetMatch → UNVERIFIABLE: bỏ khỏi điểm, báo cáo hỏi người dùng.
  if (requirement.skillIds.length === 0) {
    const preset = requirement.presetMatch;
    if (preset === null || preset === undefined) {
      return {
        requirementId: requirement.id,
        status: 'UNVERIFIABLE',
        matchedSkillId: null,
        matchVia: 'NONE',
        matchStrength: 0,
        contribution: 0,
        reasonCode: requirement.presetReasonCode ?? 'UNVERIFIABLE',
      };
    }
    const m = Math.min(1, Math.max(0, preset));
    return {
      requirementId: requirement.id,
      status: statusFor(m),
      matchedSkillId: null,
      matchVia: 'NONE',
      matchStrength: m,
      contribution: requirement.weight * m,
      reasonCode: requirement.presetReasonCode ?? (m > 0 ? 'MATCHED' : 'NOT_FOUND'),
    };
  }

  // 1b. Yêu cầu kỹ năng: thử mọi kỹ năng trong CV, giữ kỹ năng cho m lớn nhất (bestMatch).
  //     m = độ khớp (EXACT > HIERARCHY > RELATED) × bằng chứng (EXPLICIT/INFERRED) × độ gần đây (năm dùng cuối)
  //         × đủ số năm (yearsUsed / minYears, tối đa 1) × (0,5 + 0,5 × strength).
  //     F-05: kỹ năng chỉ được liệt kê → m × 0,5, trần 0,49 (tối đa WEAK_EVIDENCE).
  //     FITAND-1: yêu cầu 'ALL' nhiều kỹ năng ("JavaScript và ReactJS") → chấm TỪNG kỹ năng, m = trung bình;
  //     matchVia / kỹ năng khớp / lý do lấy theo kỹ năng yếu nhất. Trước đây mọi yêu cầu là 'ANY': CV chỉ có
  //     JavaScript vẫn MET yêu cầu "JavaScript và ReactJS".
  const optional = requirement.optionalSkillIds ?? [];
  const isAll = requirement.skillMatch === 'ALL' && requirement.skillIds.length + optional.length > 1;
  let best: { skill: FitEngineSkill; matchVia: MatchVia; m: number } | null;
  let m: number;
  let targetSkillId: string | undefined;
  if (isAll) {
    type Part = { skillId: string; match: ReturnType<typeof bestMatch> };
    const partFor = (skillId: string): Part => ({ skillId, match: bestMatch([skillId], requirement.minYears, input, asOfYear) });
    const mean = (list: Part[]) => list.reduce((sum, p) => sum + (p.match?.m ?? 0), 0) / list.length;
    // Kỹ năng mềm tuỳ chọn chỉ được làm TĂNG điểm: lấy cách tính (có / không có chúng) cho m lớn hơn.
    const required = requirement.skillIds.map(partFor);
    const withOptional = [...required, ...optional.map(partFor).filter((p) => (p.match?.m ?? 0) > 0)];
    const parts = required.length === 0 || mean(withOptional) > mean(required) ? withOptional : required;
    m = mean(parts);
    const weakest = parts.reduce((low, p) => ((p.match?.m ?? 0) < (low.match?.m ?? 0) ? p : low));
    best = weakest.match;
    targetSkillId = weakest.skillId;
  } else {
    best = bestMatch(requirement.skillIds, requirement.minYears, input, asOfYear);
    m = best?.m ?? 0;
  }

  const matchVia = best?.matchVia ?? 'NONE';
  return {
    requirementId: requirement.id,
    status: statusFor(m),
    matchedSkillId: best?.skill.skillId ?? null,
    matchVia,
    matchStrength: m,
    contribution: requirement.weight * m,
    reasonCode: reasonCodeFor(matchVia, best?.skill ?? null, requirement, asOfYear),
    ...(targetSkillId ? { targetSkillId } : {}),
  };
}

/** Bước 2 → 5 trên kết quả từng yêu cầu. */
function aggregate(
  input: FitEngineInput,
  breakdown: FitBreakdownItem[],
  mustItems: { weight: number; m: number }[],
  niceItems: { weight: number; m: number }[],
  plusItems: { weight: number; m: number }[]
): FitEngineResult {
  const { policy } = input;
  // Bước 2: độ phủ từng nhóm = trung bình có trọng số của m (nhóm rỗng tính là phủ đủ = 1).
  //         F-17.1: riêng nhóm MUST rỗng mà NICE có yêu cầu thì MUST lấy theo độ phủ NICE (trọng số MUST dồn sang
  //         NICE). Trước đây JD không có MUST tính được (thường do bóc tách không nhận ra mục "bắt buộc") cho MỌI CV
  //         không 70 điểm: dev backend được 81 STRONG cho JD Senior Frontend.
  //         FITNICE-1: chiều ngược lại cũng vậy: NICE rỗng mà MUST có yêu cầu thì NICE lấy theo độ phủ MUST. Trước đây
  //         JD chỉ có "bắt buộc" + "ưu tiên" (AI xếp hết mục "Ưu tiên" vào PLUS) cho mọi CV không 20 điểm: CV không
  //         đạt MUST nào vẫn 31 điểm, CV dùng Vue cho JD React vẫn STRONG.
  //         FITJ-5: mustWeakestWeight > 0 thì trộn thêm m của yêu cầu MUST yếu nhất (một yêu cầu cốt lõi thiếu kéo điểm
  //         xuống, không bị các yêu cầu dễ bù lại).
  const mustMean = weightedCoverage(mustItems);
  const weakestWeight = policy.mustWeakestWeight ?? 0;
  const mustRaw =
    weakestWeight > 0 && mustItems.length > 0
      ? (1 - weakestWeight) * mustMean + weakestWeight * Math.min(...mustItems.map((i) => i.m))
      : mustMean;
  const niceRaw = weightedCoverage(niceItems);
  const mustCoverage = mustItems.length === 0 && niceItems.length > 0 ? niceRaw : mustRaw;
  const niceCoverage = niceItems.length === 0 && mustItems.length > 0 ? mustRaw : niceRaw;
  const plusCoverage = plusItems.length > 0 ? weightedCoverage(plusItems) : null;
  const domainMatch = input.domainMatch ?? 1;
  const seniorityFactorValue = seniorityFactorFor(input.seniorityDelta, policy.seniorityFactor);

  // Bước 3: điểm tổng 0–100 = (trọng số nhóm × độ phủ) × hệ số cấp bậc (CV thấp hơn JD bị nhân < 1) + thưởng PLUS.
  //         Thiếu PLUS chỉ mất phần thưởng, không bao giờ bị trừ điểm.
  const raw =
    policy.groupWeights.must * mustCoverage +
    policy.groupWeights.nice * niceCoverage +
    policy.groupWeights.domain * domainMatch;

  const plusBonus = (policy.plusBonusMax ?? DEFAULT_PLUS_BONUS_MAX) * (plusCoverage ?? 0);
  const score = Math.min(100, Math.round(100 * raw * seniorityFactorValue + plusBonus));

  // Bước 4: band theo ngưỡng của policy; có "blocker" (MUST trọng số ≥ blockerWeightThreshold mà CV không có chút
  //         bằng chứng nào) thì hạ band một bậc dù điểm cao. F-05: chỉ liệt kê tên ở mục Kỹ năng (LISTED_ONLY) chưa
  //         phải bằng chứng → vẫn là blocker, để nhồi kỹ năng không nâng được band.
  const hasBlocker = input.requirements.some((r) => {
    if (r.necessity !== 'MUST' || r.weight < policy.blockerWeightThreshold) return false;
    const item = breakdown.find((b) => b.requirementId === r.id);
    return (item?.status === 'MISSING' && item.matchStrength === 0) || item?.reasonCode === 'LISTED_ONLY';
  });

  let band: FitBand;
  if (score >= policy.bands.STRONG) band = 'STRONG';
  else if (score >= policy.bands.MODERATE) band = 'MODERATE';
  else if (score >= policy.bands.STRETCH) band = 'STRETCH';
  else band = 'MISMATCH';

  // FITJ-5: blockerMode 'NONE' giữ band theo điểm (hasBlocker vẫn báo cho giao diện / GapClassifier).
  if (hasBlocker && (policy.blockerMode ?? 'DOWNGRADE_BAND') === 'DOWNGRADE_BAND') band = downgradeBand(band);

  // Bước 5: chế độ luyện tập gợi ý. MISMATCH → CALIBRATED (luyện đúng trình độ hiện tại); STRETCH hoặc dưới 50% MUST
  //         đạt MET → GAP_FOCUSED (xoáy vào chỗ thiếu); còn lại → TARGET (bám sát JD).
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
