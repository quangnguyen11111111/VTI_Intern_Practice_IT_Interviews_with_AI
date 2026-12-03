// Tác dụng: `npm run metrics:fit-calibration`: so điểm Fit với cặp CV–JD đã gán nhãn. Chế độ `--set` (F-17) tự dựng
//   MongoDB tạm, bóc tách 18 cặp của fit-calibration-set.ts (AI thật hoặc `--lexical`), chấm Fit, ghi kết quả chạy
//   tiếp được, xuất báo cáo docs/metrics/fit-calibration.md và phiếu chấm mù cho người tuyển dụng.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * --set → MongoMemoryReplSet + seed (skill-node, fit-policy, role) → DocumentExtractionService.extractJobRequirementProfile
 *   / extractCandidateProfile (đúng đường đi khi người dùng dán chữ) → FitAssessmentService.assess (đúng công thức
 *   production) → ghi docs/metrics/fit-calibration-results.<ai|lexical>.json sau MỖI JD → dựng báo cáo.
 * Báo cáo (FitCalibration.calibrationReport): so với nhãn NHÁP của Claude (draftScore) và, nếu có
 *   docs/metrics/fit-calibration-human-ratings.csv (pairId,rater,score,note), so với nhãn NGƯỜI. Hai loại nhãn không trộn.
 * Không in nội dung JD/CV hay output AI ra log.
 * Chạy:
 *   npm run metrics:fit-calibration -- --set                 (bóc tách bằng AI theo .env, chỉ làm JD còn thiếu kết quả)
 *   npm run metrics:fit-calibration -- --set --lexical       (0 token: ép bản dự phòng LEXICAL)
 *   npm run metrics:fit-calibration -- --set --fresh         (bỏ kết quả cũ của chế độ đó, chạy lại từ đầu)
 *   npm run metrics:fit-calibration -- --report              (chỉ dựng lại báo cáo, không gọi AI)
 *   npm run metrics:fit-calibration -- --export-sheet        (xuất phiếu chấm mù + mẫu CSV, không gọi AI)
 *   npm run metrics:fit-calibration -- <pairs.json>          (chế độ cũ: cặp đã tải vào DB thật, xem *.example.json)
 */
// Must load before any tsyringe-decorated module.
import 'reflect-metadata';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { getEnv } from '../config/env';
import { container } from '../config/di';
import { FitAssessmentService, ENGINE_VERSION } from '../services/fit/FitAssessmentService';
import { compute } from '../services/fit/FitEngine';
import {
  bandOf,
  calibrationReport,
  CalibrationRow,
  HumanRating,
  parseHumanRatings,
  spearman,
  withinJdOrderAgreement,
} from '../services/fit/FitCalibration';
import { CALIBRATION_JDS, CALIBRATION_PAIRS } from './fit-calibration-set';

dotenv.config();

const METRICS_DIR = 'docs/metrics';
const REPORT_PATH = `${METRICS_DIR}/fit-calibration.md`;
export const FIT_HUMAN_RATINGS_PATH = `${METRICS_DIR}/fit-calibration-human-ratings.csv`;
const SHEET_PATH = `${METRICS_DIR}/fit-calibration-phieu-cham.md`;
const TEMPLATE_PATH = `${METRICS_DIR}/fit-calibration-human-ratings.template.csv`;
const resultsPath = (mode: ExtractMode) => `${METRICS_DIR}/fit-calibration-results.${mode.toLowerCase()}.json`;
// Hai CV cùng JD chỉ tính vào "đúng thứ tự" khi nhãn chênh nhau từ ngưỡng này (nhãn sát nhau thì thứ tự không có nghĩa).
const ORDER_MIN_GAP = 10;

type ExtractMode = 'AI' | 'LEXICAL';

interface PairResult {
  score: number;
  band: string;
  cvMode: string;
  jdMode: string;
  hasBlocker: boolean;
  mustCoverage: number;
  at: string;
}

interface ResultsFile {
  mode: ExtractMode;
  model: string | null;
  engineVersion: string;
  policyVersion: number | null;
  pairs: Record<string, PairResult>;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
const BANDS = { STRONG: 75, MODERATE: 55, STRETCH: 35 };

// ------------------------------------------------------------------ chế độ cũ: cặp đã có trong DB thật
interface PairFile {
  pairs: { pairId: string; userId: string; candidateProfileId: string; jobProfileId: string; humanScores: number[] }[];
}

async function runPairFile(path: string) {
  const file = JSON.parse(readFileSync(path, 'utf8')) as PairFile;
  try {
    await mongoose.connect(getEnv().MONGODB_URI);
    const service = container.resolve(FitAssessmentService);

    const rows: CalibrationRow[] = [];
    let bands = BANDS;
    let policyVersion: number | null = null;
    for (const pair of file.pairs) {
      try {
        const { cv, jd, policy } = await service.loadInputs(pair.userId, pair.candidateProfileId, pair.jobProfileId);
        const ctx = await service.buildContext(cv, jd, policy);
        bands = policy.bands;
        policyVersion = policy.version;
        rows.push({ pairId: pair.pairId, engineScore: compute(ctx.engineInput).score, humanScores: pair.humanScores });
      } catch (error) {
        console.warn(`Bỏ qua cặp ${pair.pairId}:`, error instanceof Error ? error.message : error);
      }
    }

    const report = calibrationReport(rows, bands);
    console.log(`FitPolicy v${policyVersion ?? '?'} — ${report.pairCount} cặp có điểm người chấm`);
    console.log(`MAE (điểm)            : ${report.mae.toFixed(1)}`);
    console.log(`Spearman              : ${report.spearman === null ? 'n/a (cần >= 3 cặp)' : report.spearman.toFixed(3)}`);
    console.log(`Trùng band            : ${pct(report.bandAgreement)}`);
    console.log(
      `Lệch giữa người chấm  : ${report.interRaterMae === null ? 'n/a (cần >= 2 người chấm/cặp)' : report.interRaterMae.toFixed(1)}`
    );
    console.log('\nCác cặp lệch nhiều nhất:');
    for (const p of report.worstPairs) {
      console.log(`  ${p.pairId}: engine ${p.engineScore} vs người ${p.humanMean.toFixed(1)} (lệch ${p.error.toFixed(1)})`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

// ------------------------------------------------------------------ chế độ --set: bộ 18 cặp, DB tạm
function loadResults(mode: ExtractMode): ResultsFile | null {
  const path = resultsPath(mode);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8')) as ResultsFile;
}

async function runSet(mode: ExtractMode, fresh: boolean) {
  const previous = fresh ? null : loadResults(mode);
  // Kết quả của engine / policy cũ không dùng tiếp: đổi ENGINE_VERSION là đổi điểm.
  const results: ResultsFile =
    previous && previous.engineVersion === ENGINE_VERSION
      ? previous
      : { mode, model: null, engineVersion: ENGINE_VERSION, policyVersion: null, pairs: {} };
  const save = () => writeFileSync(resultsPath(mode), `${JSON.stringify(results, null, 2)}\n`);

  const todo = CALIBRATION_JDS.filter((jd) =>
    CALIBRATION_PAIRS.some((p) => p.jdId === jd.id && !results.pairs[p.pairId])
  );
  if (todo.length === 0) {
    console.log(`Chế độ ${mode}: đã đủ ${CALIBRATION_PAIRS.length} cặp, không gọi gì thêm (thêm --fresh để chạy lại).`);
    return;
  }

  // Seed + DB tạm: không đụng DB thật trong .env. Nạp động để chế độ --report không cần mongodb-memory-server.
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  const { seedSkillNodes } = await import('../seeds/skill-node.seed');
  const { seedFitPolicy } = await import('../seeds/fit-policy.seed');
  const { seedRoles } = await import('../seeds/role.seed');
  const { DocumentExtractionService } = await import('../services/intake/DocumentExtractionService');
  const { default: FitPolicy } = await import('../models/fit-policy.model');

  if (mode === 'LEXICAL') {
    // Provider luôn lỗi → DocumentExtractionService rơi về LEXICAL, đúng như khi Gemini không gọi được. 0 token.
    const failing = new Proxy(
      {},
      {
        get: (_target, prop) =>
          prop === 'then' ? undefined : async () => Promise.reject(new Error('fit-calibration: ep LEXICAL')),
      }
    );
    container.register('IAiProvider', { useValue: failing });
  }

  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  try {
    await mongoose.connect(replSet.getUri());
    const log = console.log;
    console.log = () => {};
    try {
      await seedSkillNodes();
      await seedFitPolicy();
      await seedRoles();
    } finally {
      console.log = log;
    }
    const policy = await FitPolicy.findOne({ status: 'PUBLISHED' }).lean();
    results.policyVersion = policy?.version ?? null;
    results.model = mode === 'AI' ? getEnv().GEMINI_MODEL : null;

    const extraction = container.resolve(DocumentExtractionService);
    const fit = container.resolve(FitAssessmentService);
    const userId = new mongoose.Types.ObjectId().toString();

    for (const jd of todo) {
      const jdProfile = await extraction.extractJobRequirementProfile({
        userId,
        label: jd.id,
        rawText: jd.text,
        sourceFormat: 'PASTED',
      });
      console.log(`${jd.id}: JD bóc tách ${jdProfile.extractionMode}, ${jdProfile.requirements.length} yêu cầu`);
      for (const pair of CALIBRATION_PAIRS.filter((p) => p.jdId === jd.id && !results.pairs[p.pairId])) {
        try {
          const cv = await extraction.extractCandidateProfile({
            userId,
            label: pair.pairId,
            rawText: pair.cvText,
            sourceFormat: 'PASTED',
          });
          const assessment = await fit.assess(userId, cv._id.toString(), jdProfile._id.toString());
          results.pairs[pair.pairId] = {
            score: assessment.score,
            band: assessment.band,
            cvMode: cv.extractionMode,
            jdMode: jdProfile.extractionMode,
            hasBlocker: assessment.hasBlocker,
            mustCoverage: assessment.mustCoverage,
            at: new Date().toISOString(),
          };
          console.log(`  ${pair.pairId}: ${assessment.score} ${assessment.band} (CV ${cv.extractionMode})`);
        } catch (error) {
          const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'UNKNOWN';
          console.warn(`  ${pair.pairId}: lỗi ${code}, bỏ qua (chạy lại lệnh để làm tiếp)`);
        }
      }
      // Ghi sau mỗi JD: hết quota giữa chừng thì phần đã chấm vẫn còn.
      save();
    }
  } finally {
    await mongoose.disconnect();
    await replSet.stop();
  }
}

// ------------------------------------------------------------------ nhãn người
function loadHumanRatings(): HumanRating[] {
  return existsSync(FIT_HUMAN_RATINGS_PATH) ? parseHumanRatings(readFileSync(FIT_HUMAN_RATINGS_PATH, 'utf8')) : [];
}

function metricsBlock(title: string, results: ResultsFile, labelOf: (pairId: string) => number[] | undefined): string[] {
  const rows: CalibrationRow[] = CALIBRATION_PAIRS.filter((p) => results.pairs[p.pairId] && labelOf(p.pairId)?.length).map(
    (p) => ({ pairId: p.pairId, engineScore: results.pairs[p.pairId].score, humanScores: labelOf(p.pairId)! })
  );
  if (rows.length === 0) return [`**${title}:** chưa có cặp nào có nhãn.`, ''];
  const report = calibrationReport(rows, BANDS);
  const order = withinJdOrderAgreement(
    CALIBRATION_PAIRS,
    (id) => {
      const l = labelOf(id);
      return l?.length ? mean(l) : undefined;
    },
    (id) => results.pairs[id]?.score,
    ORDER_MIN_GAP
  );
  // Độ lệch có dấu: engine cao hơn (+) hay thấp hơn (−) nhãn, để biết nên chỉnh trọng số theo chiều nào.
  const bias = mean(rows.map((r) => r.engineScore - mean(r.humanScores)));
  // Band người dùng thật sự thấy: đã hạ một bậc nếu có blocker (FitEngine bước 4), khác band suy từ điểm.
  const shownBandAgree = mean(
    rows.map((r) => (results.pairs[r.pairId].band === bandOf(mean(r.humanScores), BANDS) ? 1 : 0))
  );
  return [
    `**${title}** (${report.pairCount} cặp)`,
    '',
    '| Chỉ số | Giá trị | Cách đọc |',
    '|---|--:|---|',
    `| MAE (điểm) | ${report.mae.toFixed(1)} | Engine lệch nhãn trung bình bao nhiêu điểm |`,
    `| Lệch có dấu (engine − nhãn) | ${bias >= 0 ? '+' : ''}${bias.toFixed(1)} | Dương: engine chấm cao hơn người |`,
    `| Spearman | ${report.spearman === null ? 'n/a' : report.spearman.toFixed(2)} | Thứ hạng engine giống thứ hạng nhãn (1 = y hệt) |`,
    `| Trùng band (suy từ điểm) | ${pct(report.bandAgreement)} | Cùng STRONG / MODERATE / STRETCH / MISMATCH |`,
    `| Trùng band (band hiển thị) | ${pct(shownBandAgree)} | Band trên báo cáo Fit, đã hạ bậc khi có blocker |`,
    `| Đúng thứ tự trong cùng JD | ${order.total ? `${order.agree}/${order.total} (${pct(order.agree / order.total)})` : 'n/a'} | Hai CV cùng JD, nhãn chênh ≥ ${ORDER_MIN_GAP} điểm |`,
    `| Lệch giữa người chấm | ${report.interRaterMae === null ? 'n/a (cần ≥ 2 người / cặp)' : report.interRaterMae.toFixed(1)} | Mức nhiễu sàn, engine khó tốt hơn mức này |`,
    '',
  ];
}

function buildReport() {
  const ai = loadResults('AI');
  const lexical = loadResults('LEXICAL');
  const human = loadHumanRatings();
  const humanOf = (pairId: string) => {
    const scores = human.filter((r) => r.pairId === pairId).map((r) => r.score);
    return scores.length ? scores : undefined;
  };
  const draftOf = (pairId: string) => {
    const p = CALIBRATION_PAIRS.find((x) => x.pairId === pairId);
    return p ? [p.draftScore] : undefined;
  };
  const raters = Array.from(new Set(human.map((r) => r.rater)));

  const lines: string[] = [
    '# Hiệu chuẩn điểm Fit (F-17)',
    '',
    '> File sinh tự động bởi `npm run metrics:fit-calibration -- --set` / `-- --report`. Không sửa tay.',
    '',
    `Bộ dữ liệu: \`src/scripts/fit-calibration-set.ts\`, ${CALIBRATION_JDS.length} JD × 3 CV = ${CALIBRATION_PAIRS.length} cặp. Engine \`${ENGINE_VERSION}\`, band: STRONG ≥ ${BANDS.STRONG}, MODERATE ≥ ${BANDS.MODERATE}, STRETCH ≥ ${BANDS.STRETCH}.`,
    '',
    '**Nguồn nhãn (đọc trước khi dùng số):**',
    '- *Nhãn nháp*: `draftScore` do **Claude** soạn cùng lúc với JD/CV, không nhìn điểm engine. Đây **không** phải nhãn người: chỉ cho biết engine có khớp với giả định khi soạn bộ dữ liệu hay không.',
    human.length
      ? `- *Nhãn người*: ${human.length} điểm từ ${raters.length} người chấm (${raters.join(', ')}), file \`fit-calibration-human-ratings.csv\`.`
      : '- *Nhãn người*: **chưa có**. Xuất phiếu chấm mù bằng `-- --export-sheet`, nhờ 1–2 người tuyển dụng / anh chị đi làm chấm, ghi điểm vào `fit-calibration-human-ratings.csv` rồi chạy `-- --report`.',
    '',
  ];

  for (const results of [ai, lexical]) {
    if (!results) continue;
    const done = Object.keys(results.pairs).length;
    lines.push(
      `## Bóc tách ${results.mode === 'AI' ? `bằng AI (${results.model ?? '?'})` : 'LEXICAL (dự phòng, 0 token)'}: ${done}/${CALIBRATION_PAIRS.length} cặp, FitPolicy v${results.policyVersion ?? '?'}`,
      ''
    );
    if (results.engineVersion !== ENGINE_VERSION) {
      lines.push(`> ⚠️ Kết quả chấm bằng \`${results.engineVersion}\`, engine hiện tại \`${ENGINE_VERSION}\`: chạy lại \`-- --set\`.`, '');
    }
    const fallback = Object.values(results.pairs).filter((r) => r.cvMode !== results.mode || r.jdMode !== results.mode).length;
    if (results.mode === 'AI' && fallback > 0) {
      lines.push(`> ⚠️ ${fallback} cặp có CV hoặc JD rơi về LEXICAL dù chạy chế độ AI (xem cột "Bóc tách").`, '');
    }
    lines.push(...metricsBlock('So với nhãn nháp (Claude)', results, draftOf));
    if (human.length) lines.push(...metricsBlock('So với nhãn người', results, humanOf));
  }

  lines.push('## Từng cặp', '');
  const header = ['Cặp', 'JD', 'Loại', 'Nhãn nháp'];
  if (human.length) header.push('Nhãn người (TB)');
  if (ai) header.push('AI: điểm / band', 'Bóc tách');
  if (lexical) header.push('LEXICAL: điểm / band');
  lines.push(`| ${header.join(' | ')} |`, `|${header.map(() => '---').join('|')}|`);
  for (const p of CALIBRATION_PAIRS) {
    const cells = [p.pairId, p.jdId, p.kind, `${p.draftScore} ${bandOf(p.draftScore, BANDS)}`];
    if (human.length) {
      const h = humanOf(p.pairId);
      cells.push(h ? `${mean(h).toFixed(0)} ${bandOf(mean(h), BANDS)}` : '—');
    }
    if (ai) {
      const r = ai.pairs[p.pairId];
      cells.push(r ? `${r.score} ${r.band}${r.hasBlocker ? ' (blocker)' : ''}` : '—', r ? `JD ${r.jdMode} / CV ${r.cvMode}` : '—');
    }
    if (lexical) {
      const r = lexical.pairs[p.pairId];
      cells.push(r ? `${r.score} ${r.band}` : '—');
    }
    lines.push(`| ${cells.join(' | ')} |`);
  }
  lines.push('', '## Lý do của nhãn nháp', '');
  for (const p of CALIBRATION_PAIRS) lines.push(`- **${p.pairId}** (${p.draftScore}): ${p.draftReason}`);

  if (ai && lexical) {
    const both = CALIBRATION_PAIRS.filter((p) => ai.pairs[p.pairId] && lexical.pairs[p.pairId]);
    const rho = spearman(
      both.map((p) => ai.pairs[p.pairId].score),
      both.map((p) => lexical.pairs[p.pairId].score)
    );
    lines.push(
      '',
      '## AI so với LEXICAL',
      '',
      `${both.length} cặp có cả hai. Điểm TB: AI ${mean(both.map((p) => ai.pairs[p.pairId].score)).toFixed(1)}, LEXICAL ${mean(both.map((p) => lexical.pairs[p.pairId].score)).toFixed(1)}; Spearman giữa hai bản: ${rho === null ? 'n/a' : rho.toFixed(2)}.`
    );
  }
  writeFileSync(REPORT_PATH, `${lines.join('\n')}\n`);
  console.log(`Đã ghi ${REPORT_PATH}`);
}

// ------------------------------------------------------------------ phiếu chấm mù
function exportSheet() {
  const lines = [
    '# Phiếu chấm độ phù hợp CV – JD (F-17)',
    '',
    'Cảm ơn anh/chị đã giúp chấm. Với mỗi cặp, hãy đọc JD rồi CV và cho **một điểm 0–100**: "nếu là người tuyển dụng, ứng viên này đáp ứng JD bao nhiêu phần trăm".',
    '',
    'Gợi ý thang: 75–100 rất hợp (mời phỏng vấn ngay) · 55–74 khá hợp · 35–54 còn thiếu nhiều nhưng có thể cân nhắc · 0–34 không hợp.',
    '',
    'Chấm độc lập, không trao đổi với người chấm khác. Mọi tên người, công ty là giả. Ghi điểm vào dòng `Điểm:` của từng cặp, hoặc điền thẳng vào file CSV mẫu đi kèm (`fit-calibration-human-ratings.template.csv`, cột `rater` là tên viết tắt của anh/chị).',
    '',
  ];
  for (const jd of CALIBRATION_JDS) {
    lines.push(`## ${jd.id}: ${jd.title}`, '', '```text', jd.text, '```', '');
    for (const p of CALIBRATION_PAIRS.filter((x) => x.jdId === jd.id)) {
      lines.push(`### Cặp ${p.pairId} (JD ${jd.id})`, '', '```text', p.cvText, '```', '', 'Điểm: ____ / 100    Ghi chú: ______________________', '');
    }
  }
  writeFileSync(SHEET_PATH, `${lines.join('\n')}\n`);
  const template = ['pairId,rater,score,note', ...CALIBRATION_PAIRS.map((p) => `${p.pairId},,,`)].join('\n');
  writeFileSync(TEMPLATE_PATH, `${template}\n`);
  console.log(`Đã ghi ${SHEET_PATH} và ${TEMPLATE_PATH}`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--export-sheet')) return exportSheet();
  if (args.includes('--report')) return buildReport();
  if (args.includes('--set')) {
    await runSet(args.includes('--lexical') ? 'LEXICAL' : 'AI', args.includes('--fresh'));
    return buildReport();
  }
  const path = args.find((a) => !a.startsWith('--'));
  if (!path) {
    console.error('Thiếu tham số. Ví dụ: npm run metrics:fit-calibration -- --set (xem chú thích đầu file).');
    process.exit(1);
  }
  await runPairFile(path);
}

// Chỉ chạy khi gọi trực tiếp (test import các hàm thuần mà không chạy script).
if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/fit-calibration.ts')) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Hiệu chỉnh FitEngine thất bại:', error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
