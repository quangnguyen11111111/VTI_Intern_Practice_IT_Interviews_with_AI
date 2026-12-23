// Tác dụng: `npm run metrics:fit-learn-weights` (FITJ-5): học trọng số FitPolicy từ nhãn của bộ hiệu chuẩn Fit, 0 token,
//   không cần DB. So 6 cách (công thức / người phán × policy hiện tại / học trọng số có sẵn / thêm "MUST yếu nhất"), kiểm
//   chéo bỏ-một-JD, xuất báo cáo docs/metrics/fit-weights.md và đề xuất bản nháp docs/metrics/fit-policy-proposal.json.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.5)
 * Đầu vào: docs/metrics/fit-calibration-engine-inputs.json (ghi bởi `fit-calibration -- --frozen ... --save-inputs`),
 *   nhãn người fit-calibration-human-ratings.csv (18 cặp F-17), nhãn nháp draftScore của fit-calibration-set.ts.
 * Mỗi cách chấm × tập học (HUMAN: 18 cặp có nhãn người; ALL: 30 cặp, cặp chưa có nhãn người dùng nhãn nháp) →
 *   services/fit/fit-weight-learning.ts learnPolicy (học trên toàn tập) + crossValidateByJd (bỏ từng JD) → bảng chỉ số
 *   trên dự đoán NGOÀI tập học → chọn cách có MAE kiểm chéo thấp nhất (tập ALL) → đề xuất, kiểm bằng đúng schema PATCH
 *   của API admin (validators/fit-policy.validator.ts).
 * Đề xuất KHÔNG ghi vào DB, không publish: bộ dữ liệu là nhân tạo, chỉ để chạy thử quy trình.
 * Chạy: npm run metrics:fit-learn-weights            (khoảng vài phút, in tiến độ)
 *       npm run metrics:fit-learn-weights -- --quick (ít điểm xuất phát hơn, để thử nhanh)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { compute, FitPolicyInput } from '../services/fit/FitEngine';
import { bandOf, parseHumanRatings } from '../services/fit/FitCalibration';
import {
  caseInput,
  crossValidateByJd,
  ENGINE_INPUTS_PATH,
  EngineInputsFile,
  learnPolicy,
  LearnCase,
  LearnOptions,
  Metrics,
  metricsOf,
  PARAM_SPECS,
  ParamKey,
  scoreCases,
  CaseScore,
  thetaFromPolicy,
  Theta,
} from '../services/fit/fit-weight-learning';
import { CALIBRATION_PAIRS } from './fit-calibration-set';
import { FIT_POLICY_V1 } from '../seeds/fit-policy.seed';
import { updateFitPolicyBodySchema } from '../validators/fit-policy.validator';

const HUMAN_RATINGS_PATH = 'docs/metrics/fit-calibration-human-ratings.csv';
const REPORT_PATH = 'docs/metrics/fit-weights.md';
const PROPOSAL_PATH = 'docs/metrics/fit-policy-proposal.json';
/** Chỉ đề xuất khi MAE kiểm chéo thấp hơn policy hiện tại ít nhất ngần này điểm (nhỏ hơn là nhiễu của 30 cặp). */
const MIN_GAIN = 1;

const FORMULA_PARAMS: ParamKey[] = ['must', 'domain', 'hierarchy', 'related', 'below1', 'below2', 'plusBonusMax'];
const JUDGE_PARAMS: ParamKey[] = ['must', 'domain', 'below1', 'below2', 'plusBonusMax', 'du', 'motPhan', 'chuyenDoi'];

interface Config {
  id: string;
  name: string;
  judge: boolean;
  params: ParamKey[];
}

const CONFIGS: Config[] = [
  { id: 'F0', name: 'Công thức, policy hiện tại (v1)', judge: false, params: [] },
  { id: 'F1', name: 'Công thức, học trọng số có sẵn', judge: false, params: FORMULA_PARAMS },
  { id: 'F2', name: 'Công thức + MUST yếu nhất', judge: false, params: [...FORMULA_PARAMS, 'weakest'] },
  { id: 'J0', name: 'Người phán, policy hiện tại', judge: true, params: [] },
  { id: 'J1', name: 'Người phán, học trọng số + m từng mức', judge: true, params: JUDGE_PARAMS },
  { id: 'J2', name: 'Người phán + MUST yếu nhất', judge: true, params: [...JUDGE_PARAMS, 'weakest'] },
];

type TrainingSet = 'HUMAN' | 'ALL';

const BASE: FitPolicyInput = {
  groupWeights: FIT_POLICY_V1.groupWeights,
  matchStrength: FIT_POLICY_V1.matchStrength,
  recencyFactor: FIT_POLICY_V1.recencyFactor,
  evidenceFactor: FIT_POLICY_V1.evidenceFactor,
  seniorityFactor: FIT_POLICY_V1.seniorityFactor,
  bands: FIT_POLICY_V1.bands,
  blockerWeightThreshold: FIT_POLICY_V1.blockerWeightThreshold,
  plusBonusMax: FIT_POLICY_V1.plusBonusMax,
};

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
const fmt = (v: number, digits = 1) => (Number.isNaN(v) ? '—' : v.toFixed(digits));
const signed = (v: number) => (Number.isNaN(v) ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}`);
const pct = (v: number) => (Number.isNaN(v) ? '—' : `${Math.round(v * 100)}%`);

function loadLabels() {
  const human = new Map<string, number>();
  if (existsSync(HUMAN_RATINGS_PATH)) {
    const ratings = parseHumanRatings(readFileSync(HUMAN_RATINGS_PATH, 'utf8'));
    for (const pairId of new Set(ratings.map((r) => r.pairId))) {
      human.set(pairId, mean(ratings.filter((r) => r.pairId === pairId).map((r) => r.score)));
    }
  }
  const draft = new Map(CALIBRATION_PAIRS.map((p) => [p.pairId, p.draftScore]));
  return { human, draft };
}

interface Row {
  config: Config;
  set: TrainingSet | null;
  /** Dự đoán ngoài tập học (kiểm chéo) hoặc dự đoán của policy hiện tại (không học gì). */
  outOfSample: CaseScore[];
  inSample: CaseScore[] | null;
  full: ReturnType<typeof learnPolicy> | null;
  foldThetas: Theta[];
  foldBlockers: string[];
}

function main() {
  if (!existsSync(ENGINE_INPUTS_PATH)) {
    throw new Error(`Chưa có ${ENGINE_INPUTS_PATH}: chạy npm run metrics:fit-calibration -- --frozen --judge-model gemini-3.8-flash --judge-temperature 0 --save-inputs`);
  }
  const file = JSON.parse(readFileSync(ENGINE_INPUTS_PATH, 'utf8')) as EngineInputsFile;
  const { human, draft } = loadLabels();
  const quick = process.argv.includes('--quick');
  const options = (params: ParamKey[]): LearnOptions => ({ params, lambda: 1, restarts: quick ? 1 : 6, maxSweeps: 6, seed: 20261223 });

  const pairIds = CALIBRATION_PAIRS.map((p) => p.pairId).filter((id) => file.pairs[id]);
  const casesFor = (judge: boolean, set: TrainingSet | 'EVAL'): LearnCase[] =>
    pairIds
      .filter((id) => set !== 'HUMAN' || human.has(id))
      .map((id) => ({
        pairId: id,
        jdId: file.pairs[id].jdId,
        label: human.get(id) ?? draft.get(id)!,
        input: caseInput(file.pairs[id], judge),
      }));

  const rows: Row[] = [];
  for (const config of CONFIGS) {
    const evalCases = casesFor(config.judge, 'EVAL');
    if (config.params.length === 0) {
      rows.push({ config, set: null, outOfSample: scoreCases(evalCases, BASE), inSample: null, full: null, foldThetas: [], foldBlockers: [] });
      continue;
    }
    for (const set of ['HUMAN', 'ALL'] as TrainingSet[]) {
      const started = Date.now();
      const train = casesFor(config.judge, set);
      const full = learnPolicy(train, BASE, options(config.params));
      const folds = crossValidateByJd(train, evalCases, BASE, options(config.params));
      rows.push({
        config,
        set,
        outOfSample: folds.flatMap((f) => f.predictions),
        inSample: scoreCases(evalCases, full.policy),
        full,
        foldThetas: folds.map((f) => f.theta),
        foldBlockers: folds.map((f) => f.blockerMode),
      });
      console.log(`${config.id} / ${set}: xong trong ${Math.round((Date.now() - started) / 1000)} s`);
    }
  }

  // Các nhóm cặp để báo cáo (nhãn khác nguồn không trộn).
  const humanIds = new Set(pairIds.filter((id) => human.has(id)));
  const hardIds = new Set(CALIBRATION_PAIRS.filter((p) => p.batch === 'FITJ-2').map((p) => p.pairId));
  const pick = (scores: CaseScore[], ids: Set<string>) => scores.filter((s) => ids.has(s.pairId));
  const m = (scores: CaseScore[], ids?: Set<string>): Metrics => metricsOf(ids ? pick(scores, ids) : scores, BASE.bands);

  // Chọn: MAE kiểm chéo trên 30 cặp thấp nhất, chỉ trong các cách học trên tập ALL; so với policy hiện tại (công thức).
  const baseline = rows.find((r) => r.config.id === 'F0')!;
  const baselineMae = m(baseline.outOfSample).mae;
  const learned = rows.filter((r) => r.set === 'ALL');
  const winner = learned.reduce((best, r) => (m(r.outOfSample).mae < m(best.outOfSample).mae ? r : best));
  const gain = baselineMae - m(winner.outOfSample).mae;
  const propose = gain >= MIN_GAIN;

  const lines: string[] = [
    '# Học trọng số FitPolicy (FITJ-5)',
    '',
    '> File sinh tự động bởi `npm run metrics:fit-learn-weights`. Không sửa tay.',
    '',
    `Đầu vào: \`${ENGINE_INPUTS_PATH}\` (${pairIds.length} cặp, engine \`${file.engineVersion}\`, phán quyết của người phán ${describeJudge(file.judge)}, lưu ${file.savedAt.slice(0, 10)}). Học 0 token, không gọi AI: chạy \`FitEngine.compute\` thật với từng bộ trọng số thử.`,
    '',
    '**Đọc trước khi dùng số:**',
    `- Nhãn: ${humanIds.size} cặp F-17 có nhãn **người** (trung bình 2 người chấm, hai người lệch nhau 6,9 điểm); ${hardIds.size} ca khó FITJ-2 chỉ có nhãn **nháp do Claude soạn**. Học trên tập ALL là học theo cả ý của Claude.`,
    '- Bộ dữ liệu nhỏ và nhân tạo. Đề xuất bên dưới **chỉ để chạy thử quy trình**, không publish.',
    '- "Kiểm chéo bỏ-một-JD": học trên 5 JD, chấm JD thứ 6 chưa thấy, lặp 6 lần. Đây là số đáng tin; "trên tập học" luôn đẹp hơn vì đã khớp chính các cặp đó.',
    `- Ràng buộc: trọng số dương, MUST > NICE, tổng nhóm = 1, khớp đúng ≥ cha/con ≥ liên quan, thấp hơn 2 bậc ≤ thấp hơn 1 bậc, DU ≥ MOT_PHAN ≥ CHUYEN_DOI. Phạt đi xa policy hiện tại: đổi hết khoảng của một tham số tốn 1 điểm MAE (λ = 1).`,
    '',
    '## So sánh các cách chấm (dự đoán ngoài tập học)',
    '',
    'Các dòng F0 / J0 không học gì nên số của chúng đã là ngoài tập học. Các dòng còn lại là kiểm chéo bỏ-một-JD; cột cuối là MAE khi chấm lại chính tập học (để thấy độ "học tủ").',
    '',
    `| Cách | Học trên | Người (${humanIds.size}): MAE | Lệch | Spearman | Ca khó (${hardIds.size}, nháp): MAE | Lệch | Spearman | Cả ${pairIds.length}: MAE | Trùng band hiển thị | MAE trên tập học |`,
    '|---|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|',
  ];
  for (const r of rows) {
    const h = m(r.outOfSample, humanIds);
    const k = m(r.outOfSample, hardIds);
    const all = m(r.outOfSample);
    const mark = r === winner ? ' **← chọn**' : '';
    lines.push(
      `| ${r.config.id} ${r.config.name}${mark} | ${r.set ?? '—'} | ${fmt(h.mae)} | ${signed(h.bias)} | ${h.spearman === null ? '—' : fmt(h.spearman, 2)} | ${fmt(k.mae)} | ${signed(k.bias)} | ${k.spearman === null ? '—' : fmt(k.spearman, 2)} | ${fmt(all.mae)} | ${pct(all.bandAgree)} | ${r.inSample ? fmt(m(r.inSample).mae) : '—'} |`
    );
  }

  lines.push('', '## Trọng số học được (học trên tập ALL)', '');
  const keys = Object.keys(PARAM_SPECS) as ParamKey[];
  const learnedAll = rows.filter((r) => r.set === 'ALL');
  lines.push(
    `| Tham số | Hiện tại | ${learnedAll.map((r) => r.config.id).join(' | ')} | Khoảng qua 6 lần kiểm chéo (${winner.config.id}) |`,
    `|---|--:|${learnedAll.map(() => '--:|').join('')}---|`
  );
  const theta0 = thetaFromPolicy(BASE);
  for (const key of keys) {
    if (!learnedAll.some((r) => r.config.params.includes(key))) continue;
    const cells = learnedAll.map((r) => (r.config.params.includes(key) ? fmt(r.full!.theta[key], 2) : '·'));
    const range = winner.config.params.includes(key)
      ? `${fmt(Math.min(...winner.foldThetas.map((t) => t[key])), 2)} – ${fmt(Math.max(...winner.foldThetas.map((t) => t[key])), 2)}`
      : '—';
    lines.push(`| \`${PARAM_SPECS[key].label}\` | ${fmt(theta0[key], 2)} | ${cells.join(' | ')} | ${range} |`);
  }
  lines.push(
    `| \`groupWeights.nice\` (= 1 − must − domain) | ${fmt(1 - theta0.must - theta0.domain, 2)} | ${learnedAll.map((r) => fmt(1 - r.full!.theta.must - r.full!.theta.domain, 2)).join(' | ')} | — |`,
    `| \`blockerMode\` | DOWNGRADE_BAND | ${learnedAll.map((r) => r.full!.blockerMode).join(' | ')} | ${winner.foldBlockers.join(', ')} |`,
    '',
    '"·" = cách đó không học tham số này (giữ giá trị hiện tại). Khoảng qua các lần kiểm chéo rộng nghĩa là tham số đó chưa được dữ liệu xác định chắc.',
    ''
  );

  lines.push(
    '## Luật blocker',
    '',
    'Cùng điểm, chỉ khác blocker có hạ band hay không: tỉ lệ band hiển thị trùng band suy từ nhãn. Cột "Có blocker" đếm số cặp bị gắn cờ blocker (cờ vẫn hiện ở cả hai chế độ, chỉ khác có hạ band không).',
    ''
  );
  lines.push('| Cách | Có blocker | Người (18): hạ band | Người (18): không hạ | Cả 30: hạ band | Cả 30: không hạ |', '|---|--:|--:|--:|--:|--:|');
  for (const r of [baseline, winner]) {
    const policy = r.full?.policy ?? BASE;
    const all = casesFor(r.config.judge, 'EVAL');
    const humanOnly = all.filter((c) => human.has(c.pairId));
    const agree = (cases: LearnCase[], mode: 'DOWNGRADE_BAND' | 'NONE') =>
      pct(metricsOf(scoreCases(cases, { ...policy, blockerMode: mode }), BASE.bands).bandAgree);
    const flagged = all.filter((c) => compute({ ...c.input, policy }).hasBlocker).length;
    lines.push(
      `| ${r.config.id}${r.set ? ` (${r.set}, trên tập học)` : ''} | ${flagged}/${all.length} | ${agree(humanOnly, 'DOWNGRADE_BAND')} | ${agree(humanOnly, 'NONE')} | ${agree(all, 'DOWNGRADE_BAND')} | ${agree(all, 'NONE')} |`
    );
  }
  lines.push('');

  lines.push('## Từng cặp', '', `| Cặp | Nhãn | Nguồn nhãn | F0 | ${winner.config.id} (kiểm chéo) | Lệch F0 | Lệch ${winner.config.id} |`, '|---|--:|---|--:|--:|--:|--:|');
  for (const id of pairIds) {
    const a = baseline.outOfSample.find((s) => s.pairId === id)!;
    const b = winner.outOfSample.find((s) => s.pairId === id)!;
    lines.push(
      `| ${id} | ${Math.round(a.label)} ${bandOf(a.label, BASE.bands)} | ${human.has(id) ? 'người' : 'nháp'} | ${a.score} ${a.band} | ${b.score} ${b.band} | ${signed(a.score - a.label)} | ${signed(b.score - b.label)} |`
    );
  }
  lines.push('');

  // Đề xuất bản nháp: đúng khuôn body PATCH /admin/fit-policy/:id (kiểm bằng chính schema của API).
  const policy = winner.full!.policy;
  const patch = updateFitPolicyBodySchema.parse({
    groupWeights: policy.groupWeights,
    matchStrength: policy.matchStrength,
    seniorityFactor: policy.seniorityFactor,
    plusBonusMax: policy.plusBonusMax,
    mustWeakestWeight: policy.mustWeakestWeight,
    blockerMode: policy.blockerMode,
    ...(winner.config.judge ? { judgeLevelMatch: policy.judgeLevelMatch } : {}),
  });
  const proposal = {
    note: 'FITJ-5: đề xuất học từ 30 cặp NHÂN TẠO. CHỈ CHẠY THỬ, không publish. Áp dụng: admin tạo bản nháp (POST /admin/fit-policy) rồi PATCH /admin/fit-policy/:id với "patch".',
    generatedAt: new Date().toISOString(),
    config: { id: winner.config.id, name: winner.config.name, trainingSet: winner.set },
    requiresJudge: winner.config.judge,
    recommended: propose,
    crossValidatedMae: { current: round1(baselineMae), proposed: round1(m(winner.outOfSample).mae) },
    patch,
  };
  writeFileSync(PROPOSAL_PATH, `${JSON.stringify(proposal, null, 2)}\n`);

  lines.push(
    '## Đề xuất',
    '',
    propose
      ? `Cách **${winner.config.id} (${winner.config.name})** có MAE kiểm chéo ${fmt(m(winner.outOfSample).mae)} so với ${fmt(baselineMae)} của policy hiện tại (tốt hơn ${fmt(gain)} điểm ≥ ngưỡng ${MIN_GAIN}).${winner.config.judge ? ' Cách này cần bật người phán (`FIT_JUDGE_ENABLED=true`).' : ''} Bản nháp ở \`${PROPOSAL_PATH}\`, đúng khuôn body PATCH của API admin.`
      : `Không cách học nào tốt hơn policy hiện tại quá ${MIN_GAIN} điểm MAE kiểm chéo (tốt nhất: ${winner.config.id}, ${fmt(m(winner.outOfSample).mae)} so với ${fmt(baselineMae)}). Giữ policy hiện tại; \`${PROPOSAL_PATH}\` vẫn ghi kết quả để tham khảo (\`recommended: false\`).`,
    '',
    'Dữ liệu nhân tạo: **không publish**. Cần nhãn người trên CV thật (và nhãn người cho ca khó) rồi chạy lại.',
    ''
  );
  writeFileSync(REPORT_PATH, `${lines.join('\n')}\n`);
  console.log(`Đã ghi ${REPORT_PATH} và ${PROPOSAL_PATH}. Chọn ${winner.config.id} (${winner.set}), MAE kiểm chéo ${fmt(m(winner.outOfSample).mae)} so với ${fmt(baselineMae)}.`);
}

const round1 = (v: number) => Math.round(v * 10) / 10;

function describeJudge(judge: unknown): string {
  const j = judge as { enabled?: boolean; model?: string; temperature?: number } | null;
  return j?.enabled ? `\`${j.model}\` nhiệt độ ${j.temperature}` : '(không có)';
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/fit-learn-weights.ts')) {
  try {
    main();
  } catch (error) {
    console.error('Học trọng số thất bại:', error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
