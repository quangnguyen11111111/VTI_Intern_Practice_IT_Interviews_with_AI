// Tác dụng: `npm run metrics:fit-calibration`: so điểm Fit với cặp CV–JD đã gán nhãn. `--set` tự dựng MongoDB tạm,
//   bóc tách các cặp của fit-calibration-set.ts (AI thật hoặc `--lexical`), chấm Fit, ghi kết quả chạy tiếp được;
//   `--frozen` (FITJ-2) chấm lại trên bản bóc tách đã đóng băng, có / không có người phán từng yêu cầu (FITJ-3); xuất
//   báo cáo docs/metrics/fit-calibration.md và phiếu chấm (tổng điểm, hoặc từng yêu cầu) cho người tuyển dụng.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * --set → withSeededDb (MongoMemoryReplSet + seed skill-node, fit-policy, role) → DocumentExtractionService
 *   .extractJobRequirementProfile / extractCandidateProfile (đúng đường đi khi người dùng dán chữ) → FitAssessmentService
 *   .assess (đúng công thức production) → ghi docs/metrics/fit-calibration-results.<ai|lexical>.json sau MỖI JD → báo cáo.
 *   --save-frozen thì ghi thêm hồ sơ đã bóc tách vào fit-calibration-frozen-profiles.json (fit-calibration-frozen.ts).
 * --frozen → withSeededDb → nạp hồ sơ đóng băng (đổi mã kỹ năng → id của lần seed này) → FitAssessmentService.assess
 *   (kể cả người phán FitRequirementJudge nếu bật) → fit-calibration-results.frozen[.<cấu hình>].json. 0 token bóc tách,
 *   cùng đầu vào mọi lần: so cách chấm (FITJ-3, FITJ-5) ở đây, báo cáo có bảng "So sánh cách chấm trên bản đóng băng".
 * Báo cáo (FitCalibration.calibrationReport): so với nhãn NHÁP của Claude (draftScore, tách 18 cặp F-17 / 12 ca khó
 *   FITJ-2) và, nếu có docs/metrics/fit-calibration-human-ratings.csv (pairId,rater,score,note), so với nhãn NGƯỜI. Hai
 *   loại nhãn không trộn. Nhãn theo từng yêu cầu: fit-calibration-requirement-ratings.csv (FitCalibration
 *   .requirementAgreement).
 * Không in nội dung JD/CV hay output AI ra log.
 * Chạy:
 *   npm run metrics:fit-calibration -- --set                 (bóc tách bằng AI theo .env, chỉ làm JD còn thiếu kết quả)
 *   npm run metrics:fit-calibration -- --set --lexical       (0 token: ép bản dự phòng LEXICAL)
 *   npm run metrics:fit-calibration -- --set --fresh         (bỏ kết quả cũ của chế độ đó, chạy lại từ đầu)
 *   npm run metrics:fit-calibration -- --set --fresh --save-frozen   (FITJ-2: như trên + đóng băng hồ sơ đã bóc tách)
 *   npm run metrics:fit-calibration -- --frozen              (FITJ-2: chấm trên bản đóng băng, 0 token bóc tách; người
 *                                                             phán theo .env, ghi fit-calibration-results.frozen.json)
 *   npm run metrics:fit-calibration -- --frozen --no-judge   (FITJ-3: chỉ công thức, ghi ...frozen.nojudge.json)
 *   npm run metrics:fit-calibration -- --frozen --judge-model gemini-3.1-pro-preview --judge-temperature 0 [--tag lan2]
 *       (FITJ-3: thử một cấu hình người phán, ghi ...frozen.judge-<model>-t<t>[-<tag>].json; chạy 2 lần để đo nhiễu)
 *   npm run metrics:fit-calibration -- --frozen --judge-model gemini-3.8-flash --judge-temperature 0 --save-inputs
 *       (FITJ-5: lưu thêm đầu vào FitEngine (chưa gắn phán quyết) + phán quyết của từng cặp vào
 *        fit-calibration-engine-inputs.json, để metrics:fit-learn-weights học trọng số offline, 0 token)
 *   npm run metrics:fit-calibration -- --report              (chỉ dựng lại báo cáo, không gọi AI)
 *   npm run metrics:fit-calibration -- --export-sheet        (xuất phiếu chấm mù tổng điểm + mẫu CSV, không gọi AI)
 *   npm run metrics:fit-calibration -- --export-requirement-sheet   (FITJ-2: phiếu chấm từng yêu cầu, cần bản đóng băng)
 *   npm run metrics:fit-calibration -- --set --model gemini-3.1-pro-preview --temperature 1
 *       (FITJ-1: thử một cấu hình bóc tách khác .env; kết quả ghi file riêng fit-calibration-results.ai.<model>-t<t>.json,
 *        báo cáo có bảng "So sánh cấu hình bóc tách". Chạy 2 lần cùng cấu hình để biết mức lệch giữa hai lần chạy.)
 *   npm run metrics:fit-calibration -- <pairs.json>          (cặp đã tải vào DB thật qua app, kể cả CV thật; xem *.example.json)
 */
// Must load before any tsyringe-decorated module.
import 'reflect-metadata';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { AppEnv, getEnv } from '../config/env';
import { container } from '../config/di';
import { FitAssessmentService, ENGINE_VERSION } from '../services/fit/FitAssessmentService';
import { compute, JudgeLevel, MatchVia, RequirementStatus } from '../services/fit/FitEngine';
import {
  bandOf,
  calibrationReport,
  CalibrationRow,
  engineRequirementLevel,
  HumanRating,
  parseHumanRatings,
  parseRequirementRatings,
  RequirementLevel,
  requirementAgreement,
  RequirementRating,
  spearman,
  withinJdOrderAgreement,
} from '../services/fit/FitCalibration';
import { CALIBRATION_JDS, CALIBRATION_PAIRS } from './fit-calibration-set';
import { FROZEN_PROFILES_PATH, FrozenProfilesFile, freezeProfile, textHash, thawProfile } from './fit-calibration-frozen';
import { IFitAssessment, IFitJudgeMeta } from '../models/fit-assessment.model';
import { FIT_JUDGE_PROMPT_VERSION } from '../services/ai/fit-judge-prompt';
import { ENGINE_INPUTS_PATH, EngineInputsFile } from '../services/fit/fit-weight-learning';

dotenv.config();

const METRICS_DIR = 'docs/metrics';
const REPORT_PATH = `${METRICS_DIR}/fit-calibration.md`;
export const FIT_HUMAN_RATINGS_PATH = `${METRICS_DIR}/fit-calibration-human-ratings.csv`;
const SHEET_PATH = `${METRICS_DIR}/fit-calibration-phieu-cham.md`;
const TEMPLATE_PATH = `${METRICS_DIR}/fit-calibration-human-ratings.template.csv`;
// variant (FITJ-1): cấu hình bóc tách thử bằng --model / --temperature, ghi file riêng để không đè kết quả theo .env.
const resultsPath = (mode: ResultsMode, variant: string | null = null) =>
  `${METRICS_DIR}/fit-calibration-results.${mode.toLowerCase()}${variant ? `.${variant}` : ''}.json`;
const VARIANT_FILE = /^fit-calibration-results\.ai\.(.+)\.json$/;
// FITJ-3: cấu hình chấm thử trên bản đóng băng (--no-judge / --judge-model / --judge-temperature), mỗi cấu hình một file.
const FROZEN_VARIANT_FILE = /^fit-calibration-results\.frozen\.(.+)\.json$/;
// FITJ-2: phiếu chấm theo TỪNG yêu cầu JD + CSV nhãn của người chấm.
const REQUIREMENT_SHEET_PATH = `${METRICS_DIR}/fit-calibration-phieu-cham-yeu-cau.md`;
const REQUIREMENT_TEMPLATE_PATH = `${METRICS_DIR}/fit-calibration-requirement-ratings.template.csv`;
export const FIT_REQUIREMENT_RATINGS_PATH = `${METRICS_DIR}/fit-calibration-requirement-ratings.csv`;
// Hai CV cùng JD chỉ tính vào "đúng thứ tự" khi nhãn chênh nhau từ ngưỡng này (nhãn sát nhau thì thứ tự không có nghĩa).
const ORDER_MIN_GAP = 10;

type ExtractMode = 'AI' | 'LEXICAL';
/** FROZEN (FITJ-2): chấm trên bản bóc tách đã đóng băng, không bóc tách lại. */
type ResultsMode = ExtractMode | 'FROZEN';

interface PairResult {
  score: number;
  band: string;
  cvMode: string;
  jdMode: string;
  hasBlocker: boolean;
  mustCoverage: number;
  /** FITJ-2: kết quả từng yêu cầu (m = độ khớp 0..1), để so với nhãn theo yêu cầu. File cũ không có. */
  requirements?: { id: string; status: RequirementStatus; matchVia: MatchVia; m: number; judgeLevel?: JudgeLevel | null }[];
  /** FITJ-3: người phán đã chạy thế nào cho cặp này (AI / FALLBACK / OFF); file cũ không có. */
  judgeMode?: IFitJudgeMeta['mode'];
  judgeReason?: string | null;
  at: string;
}

/** FITJ-3: cấu hình người phán thật sự dùng lúc chấm (đúng quy tắc của GeminiAiProvider.overrideFor). */
interface JudgeConfig {
  enabled: boolean;
  model: string | null;
  temperature: number | null;
  promptVersion: string | null;
}

interface ResultsFile {
  mode: ResultsMode;
  /** Model bóc tách CV/JD thật sự dùng (GEMINI_EXTRACTION_MODEL, trống thì GEMINI_MODEL). */
  model: string | null;
  /** FITJ-1: nhiệt độ bóc tách thật sự dùng; file cũ không có trường này. */
  temperature?: number | null;
  engineVersion: string;
  policyVersion: number | null;
  /** FITJ-3: chỉ file chấm trên bản đóng băng; file cũ không có (= chưa có người phán). */
  judge?: JudgeConfig;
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

// ------------------------------------------------------------------ chế độ --set / --frozen: bộ cặp mẫu, DB tạm
function loadResults(mode: ResultsMode, variant: string | null = null): ResultsFile | null {
  const path = resultsPath(mode, variant);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8')) as ResultsFile;
}

/** Cấu hình bóc tách CV/JD thật sự dùng, đúng quy tắc của GeminiAiProvider (trống = cấu hình chung). */
function extractionConfig(env: AppEnv): { model: string; temperature: number } {
  return {
    model: env.GEMINI_EXTRACTION_MODEL || env.GEMINI_MODEL,
    temperature: env.GEMINI_EXTRACTION_TEMPERATURE ?? env.GEMINI_TEMPERATURE,
  };
}

/** Cấu hình người phán thật sự dùng (trống = cấu hình chung), FITJ-3. */
function judgeConfig(env: AppEnv): JudgeConfig {
  if (!env.FIT_JUDGE_ENABLED) return { enabled: false, model: null, temperature: null, promptVersion: null };
  return {
    enabled: true,
    model: env.GEMINI_FIT_JUDGE_MODEL || env.GEMINI_MODEL,
    temperature: env.GEMINI_FIT_JUDGE_TEMPERATURE ?? env.GEMINI_TEMPERATURE,
    promptVersion: FIT_JUDGE_PROMPT_VERSION,
  };
}

/** Kết quả một cặp từ FitAssessment vừa chấm (kèm từng yêu cầu, FITJ-2, để so với nhãn theo yêu cầu). */
function pairResult(assessment: IFitAssessment, cvMode: string, jdMode: string): PairResult {
  return {
    score: assessment.score,
    band: assessment.band,
    cvMode,
    jdMode,
    hasBlocker: assessment.hasBlocker,
    mustCoverage: assessment.mustCoverage,
    requirements: assessment.breakdown.map((b) => ({
      id: b.requirementId,
      status: b.status,
      matchVia: b.matchVia,
      m: Math.round(b.matchStrength * 1000) / 1000,
      judgeLevel: b.judgeLevel ?? null,
    })),
    judgeMode: assessment.judge?.mode ?? 'OFF',
    judgeReason: assessment.judge?.reasonCode ?? null,
    at: new Date().toISOString(),
  };
}

interface SeededDb {
  policyVersion: number | null;
  idToRef: Map<string, string>;
  refToId: Map<string, mongoose.Types.ObjectId>;
}

/**
 * Dựng MongoDB tạm + seed (kỹ năng, FitPolicy, role) rồi chạy `work`. Không đụng DB thật trong .env. Trả kèm bảng
 * id ↔ mã của lần seed này (đóng băng / nạp bản đóng băng cần). Nạp động để --report không cần mongodb-memory-server.
 */
async function withSeededDb<T>(work: (db: SeededDb) => Promise<T>): Promise<T> {
  const { MongoMemoryReplSet } = await import('mongodb-memory-server');
  const { seedSkillNodes } = await import('../seeds/skill-node.seed');
  const { seedFitPolicy } = await import('../seeds/fit-policy.seed');
  const { seedRoles } = await import('../seeds/role.seed');
  const { default: FitPolicy } = await import('../models/fit-policy.model');
  const { default: SkillNode } = await import('../models/skill-node.model');
  const { default: Role } = await import('../models/role.model');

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
    const idToRef = new Map<string, string>();
    const refToId = new Map<string, mongoose.Types.ObjectId>();
    const register = (kind: string, id: mongoose.Types.ObjectId, code: string) => {
      idToRef.set(id.toString(), `${kind}:${code}`);
      refToId.set(`${kind}:${code}`, id);
    };
    for (const node of await SkillNode.find({}, { code: 1 }).lean()) register('skill', node._id as mongoose.Types.ObjectId, node.code);
    for (const role of await Role.find({}, { code: 1 }).lean()) register('role', role._id as mongoose.Types.ObjectId, role.code);
    return await work({ policyVersion: policy?.version ?? null, idToRef, refToId });
  } finally {
    await mongoose.disconnect();
    await replSet.stop();
  }
}

function loadFrozen(): FrozenProfilesFile | null {
  return existsSync(FROZEN_PROFILES_PATH) ? (JSON.parse(readFileSync(FROZEN_PROFILES_PATH, 'utf8')) as FrozenProfilesFile) : null;
}

async function runSet(mode: ExtractMode, fresh: boolean, variant: string | null = null, saveFrozen = false) {
  if (saveFrozen && (mode !== 'AI' || variant)) throw new Error('--save-frozen chỉ dùng với chế độ AI theo .env');
  // AppEnv đã đăng ký trong container (đã ghi đè --model / --temperature nếu có): đúng cấu hình provider sẽ gọi.
  const used = extractionConfig(container.resolve<AppEnv>('AppEnv'));
  const previous = fresh ? null : loadResults(mode, variant);
  // Kết quả của engine cũ, hoặc của cấu hình bóc tách khác (FITJ-2: .env đổi model), không dùng tiếp: trộn hai cấu
  // hình trong một file làm sai mọi chỉ số.
  const reusable =
    previous !== null &&
    previous.engineVersion === ENGINE_VERSION &&
    (mode !== 'AI' || (previous.model === used.model && previous.temperature === used.temperature));
  const results: ResultsFile =
    reusable && previous ? previous : { mode, model: null, engineVersion: ENGINE_VERSION, policyVersion: null, pairs: {} };
  if (previous && !reusable) console.log(`Kết quả cũ khác engine / cấu hình bóc tách: chạy lại từ đầu cả ${CALIBRATION_PAIRS.length} cặp.`);
  const save = () => writeFileSync(resultsPath(mode, variant), `${JSON.stringify(results, null, 2)}\n`);

  const todo = CALIBRATION_JDS.filter((jd) =>
    CALIBRATION_PAIRS.some((p) => p.jdId === jd.id && !results.pairs[p.pairId])
  );
  if (todo.length === 0) {
    console.log(`Chế độ ${mode}: đã đủ ${CALIBRATION_PAIRS.length} cặp, không gọi gì thêm (thêm --fresh để chạy lại).`);
    return;
  }

  const { DocumentExtractionService, EXTRACTOR_VERSION } = await import('../services/intake/DocumentExtractionService');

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

  // FITJ-2: --save-frozen gộp hồ sơ vừa bóc tách vào file đóng băng; file cũ của cấu hình khác thì làm lại từ đầu.
  const oldFrozen = loadFrozen();
  const sameConfig =
    oldFrozen !== null &&
    oldFrozen.extraction.model === used.model &&
    oldFrozen.extraction.temperature === used.temperature &&
    oldFrozen.extraction.extractorVersion === EXTRACTOR_VERSION;
  const frozen: FrozenProfilesFile =
    sameConfig && oldFrozen ? oldFrozen : { extraction: { ...used, extractorVersion: EXTRACTOR_VERSION }, frozenAt: '', jds: {}, cvs: {} };
  const saveFrozenFile = () => {
    frozen.frozenAt = new Date().toISOString();
    writeFileSync(FROZEN_PROFILES_PATH, `${JSON.stringify(frozen, null, 2)}\n`);
  };

  await withSeededDb(async ({ policyVersion, idToRef }) => {
    results.policyVersion = policyVersion;
    results.model = mode === 'AI' ? used.model : null;
    results.temperature = mode === 'AI' ? used.temperature : null;

    const extraction = container.resolve(DocumentExtractionService);
    const fit = container.resolve(FitAssessmentService);
    const userId = new mongoose.Types.ObjectId().toString();
    // Hồ sơ mới tạo là document Mongoose; nhánh trả từ cache có thể là object thường.
    const freeze = (doc: unknown) => {
      const plain = typeof (doc as { toObject?: unknown }).toObject === 'function' ? (doc as { toObject(): unknown }).toObject() : doc;
      return freezeProfile(plain, idToRef) as Record<string, unknown>;
    };

    for (const jd of todo) {
      const jdProfile = await extraction.extractJobRequirementProfile({
        userId,
        label: jd.id,
        rawText: jd.text,
        sourceFormat: 'PASTED',
      });
      console.log(`${jd.id}: JD bóc tách ${jdProfile.extractionMode}, ${jdProfile.requirements.length} yêu cầu`);
      // Chỉ đóng băng bản AI: bản LEXICAL là do AI lỗi, đóng băng nó làm hỏng mọi lần đo sau.
      if (saveFrozen && jdProfile.extractionMode === 'AI') {
        frozen.jds[jd.id] = { textHash: textHash(jd.text), profile: freeze(jdProfile) };
      }
      for (const pair of CALIBRATION_PAIRS.filter((p) => p.jdId === jd.id && !results.pairs[p.pairId])) {
        try {
          const cv = await extraction.extractCandidateProfile({
            userId,
            label: pair.pairId,
            rawText: pair.cvText,
            sourceFormat: 'PASTED',
          });
          if (saveFrozen && cv.extractionMode === 'AI') {
            frozen.cvs[pair.pairId] = { textHash: textHash(pair.cvText), profile: freeze(cv) };
          }
          const assessment = await fit.assess(userId, cv._id.toString(), jdProfile._id.toString());
          results.pairs[pair.pairId] = pairResult(assessment, cv.extractionMode, jdProfile.extractionMode);
          console.log(`  ${pair.pairId}: ${assessment.score} ${assessment.band} (CV ${cv.extractionMode})`);
        } catch (error) {
          const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'UNKNOWN';
          console.warn(`  ${pair.pairId}: lỗi ${code}, bỏ qua (chạy lại lệnh để làm tiếp)`);
        }
      }
      // Ghi sau mỗi JD: hết quota giữa chừng thì phần đã chấm vẫn còn.
      save();
      if (saveFrozen) saveFrozenFile();
    }
  });
}

/**
 * FITJ-2 `--frozen`: chấm Fit trên bản bóc tách đã đóng băng (0 token bóc tách, cùng đầu vào mọi lần). Cặp có chữ JD /
 * CV đã đổi so với lúc đóng băng, hoặc chưa được đóng băng, thì bỏ qua và báo. FITJ-3: người phán chạy theo AppEnv của
 * container (đã ghi đè bằng --no-judge / --judge-model / --judge-temperature nếu có); `variant` null = theo .env.
 */
async function runFrozen(variant: string | null = null, saveInputs = false) {
  const frozen = loadFrozen();
  if (!frozen) throw new Error(`Chưa có ${FROZEN_PROFILES_PATH}: chạy --set --fresh --save-frozen trước`);
  const { default: CandidateProfile } = await import('../models/candidate-profile.model');
  const { default: JobRequirementProfile } = await import('../models/job-requirement-profile.model');

  const results: ResultsFile = {
    mode: 'FROZEN',
    model: frozen.extraction.model,
    temperature: frozen.extraction.temperature,
    engineVersion: ENGINE_VERSION,
    policyVersion: null,
    judge: judgeConfig(container.resolve<AppEnv>('AppEnv')),
    pairs: {},
  };
  const inputs: EngineInputsFile = {
    engineVersion: ENGINE_VERSION,
    judge: results.judge ?? null,
    asOfYear: new Date().getFullYear(),
    savedAt: new Date().toISOString(),
    pairs: {},
  };
  const judgeLabel = results.judge?.enabled ? `người phán ${results.judge.model} t${results.judge.temperature}` : 'không người phán';
  console.log(`Chấm trên bản đóng băng, ${judgeLabel}.`);
  await withSeededDb(async ({ policyVersion, refToId }) => {
    results.policyVersion = policyVersion;
    const fit = container.resolve(FitAssessmentService);
    const { default: FitPolicy } = await import('../models/fit-policy.model');
    const policy = await FitPolicy.findOne({ status: 'PUBLISHED' }).sort({ version: -1 });
    const userId = new mongoose.Types.ObjectId();
    for (const jd of CALIBRATION_JDS) {
      const entry = frozen.jds[jd.id];
      if (!entry || entry.textHash !== textHash(jd.text)) {
        console.warn(`${jd.id}: ${entry ? 'chữ JD đã đổi' : 'chưa đóng băng'}, bỏ qua các cặp của JD này`);
        continue;
      }
      const jdProfile = await JobRequirementProfile.create({ ...(thawProfile(entry.profile, refToId) as object), userId });
      for (const pair of CALIBRATION_PAIRS.filter((p) => p.jdId === jd.id)) {
        const cvEntry = frozen.cvs[pair.pairId];
        if (!cvEntry || cvEntry.textHash !== textHash(pair.cvText)) {
          console.warn(`  ${pair.pairId}: ${cvEntry ? 'chữ CV đã đổi' : 'chưa đóng băng'}, bỏ qua`);
          continue;
        }
        const cv = await CandidateProfile.create({ ...(thawProfile(cvEntry.profile, refToId) as object), userId });
        const assessment = await fit.assess(userId.toString(), cv._id.toString(), jdProfile._id.toString());
        results.pairs[pair.pairId] = pairResult(assessment, cv.extractionMode, jdProfile.extractionMode);
        if (saveInputs && policy) {
          // Đầu vào công thức (chưa gắn phán quyết, bỏ policy: bộ học thay policy) + phán quyết đã lưu của báo cáo.
          const { engineInput } = await fit.buildContext(cv, jdProfile, policy);
          const { policy: _omit, ...rest } = engineInput;
          void _omit;
          inputs.pairs[pair.pairId] = {
            jdId: jd.id,
            input: { ...rest, asOfYear: inputs.asOfYear },
            judgments: assessment.requirementJudgments.map((j) => ({ requirementId: j.requirementId, level: j.level, listedOnly: j.listedOnly })),
          };
        }
        const judged = assessment.judge?.mode === 'AI' ? `, phán ${assessment.requirementJudgments.length} yêu cầu` : `, người phán ${assessment.judge?.mode ?? 'OFF'}${assessment.judge?.reasonCode ? ` ${assessment.judge.reasonCode}` : ''}`;
        console.log(`  ${pair.pairId}: ${assessment.score} ${assessment.band}${judged}`);
      }
    }
  });
  writeFileSync(resultsPath('FROZEN', variant), `${JSON.stringify(results, null, 2)}\n`);
  if (saveInputs) {
    writeFileSync(ENGINE_INPUTS_PATH, `${JSON.stringify(inputs)}\n`);
    console.log(`Đã lưu đầu vào FitEngine của ${Object.keys(inputs.pairs).length} cặp vào ${ENGINE_INPUTS_PATH}`);
  }
  console.log(`Chấm trên bản đóng băng: ${Object.keys(results.pairs).length}/${CALIBRATION_PAIRS.length} cặp (0 token bóc tách).`);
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

/** Các file kết quả của cấu hình bóc tách thử (--model / --temperature), xếp theo tên. */
function loadVariants(): { variant: string; results: ResultsFile }[] {
  if (!existsSync(METRICS_DIR)) return [];
  return readdirSync(METRICS_DIR)
    .map((name) => VARIANT_FILE.exec(name)?.[1])
    .filter((v): v is string => Boolean(v))
    .sort()
    .map((variant) => ({ variant, results: loadResults('AI', variant)! }));
}

/** FITJ-3: các file chấm thử trên bản đóng băng (--no-judge / --judge-model ...), xếp theo tên. */
function loadFrozenVariants(): { variant: string; results: ResultsFile }[] {
  if (!existsSync(METRICS_DIR)) return [];
  return readdirSync(METRICS_DIR)
    .map((name) => FROZEN_VARIANT_FILE.exec(name)?.[1])
    .filter((v): v is string => Boolean(v))
    .sort()
    .map((variant) => ({ variant, results: loadResults('FROZEN', variant)! }));
}

/**
 * Mức lệch giữa các lần chạy CÙNG cấu hình: trung bình |điểm lần A − điểm lần B| của cùng một cặp, và số cặp đổi band.
 * Hai cấu hình chênh nhau ít hơn mức này là nhiễu.
 */
function runToRun(runs: ResultsFile[]): { meanDiff: number | null; bandChanged: number; compared: number } {
  const diffs: number[] = [];
  let bandChanged = 0;
  for (let i = 0; i < runs.length; i++) {
    for (let j = i + 1; j < runs.length; j++) {
      for (const p of CALIBRATION_PAIRS) {
        const [a, b] = [runs[i].pairs[p.pairId], runs[j].pairs[p.pairId]];
        if (!a || !b) continue;
        diffs.push(Math.abs(a.score - b.score));
        if (a.band !== b.band) bandChanged++;
      }
    }
  }
  return { meanDiff: diffs.length ? mean(diffs) : null, bandChanged, compared: diffs.length };
}

/**
 * FITJ-1: một dòng mỗi cấu hình bóc tách (theo .env + các biến thể), cùng chỉ số với bảng chính; thêm mức lệch giữa
 * hai lần chạy CÙNG cấu hình (nhiệt độ > 0 nên mỗi lần bóc tách hơi khác): chênh lệch giữa hai cấu hình nhỏ hơn mức
 * này là nhiễu, không phải cấu hình tốt hơn.
 */
function comparisonSection(
  entries: { label: string; results: ResultsFile }[],
  labelOf: (pairId: string) => number[] | undefined,
  labelName: string
): string[] {
  const lines = [
    '## So sánh cấu hình bóc tách (FITJ-1)',
    '',
    `So với ${labelName}. Cột "Rơi LEXICAL": số cặp có CV hoặc JD bóc tách lỗi, phải dùng bản dự phòng (thường do hết giờ chờ hoặc JSON bị cắt).`,
    '',
    '| Cấu hình | Model | Nhiệt độ | Cặp | Rơi LEXICAL | MAE | Lệch có dấu | Spearman | Trùng band hiển thị |',
    '|---|---|--:|--:|--:|--:|--:|--:|--:|',
  ];
  const metricsOf = new Map<ResultsFile, ReturnType<typeof runMetrics>>();
  for (const { label, results } of entries) {
    const m = runMetrics(results, labelOf);
    metricsOf.set(results, m);
    const outdated = results.engineVersion !== ENGINE_VERSION ? ` ⚠️ ${results.engineVersion}` : '';
    const head = `| ${label}${outdated} | ${results.model ?? '?'} | ${results.temperature ?? '?'} | ${Object.keys(results.pairs).length}/${CALIBRATION_PAIRS.length} | ${m.fallback}`;
    lines.push(
      m.mae === null
        ? `${head} | — | — | — | — |`
        : `${head} | ${m.mae.toFixed(1)} | ${m.bias! >= 0 ? '+' : ''}${m.bias!.toFixed(1)} | ${m.spearman === null ? 'n/a' : m.spearman.toFixed(2)} | ${pct(m.shownBand!)} |`
    );
  }

  // Gộp các lần chạy cùng (model, nhiệt độ): trung bình, mức lệch giữa các lần, số lần rơi LEXICAL, thời gian.
  const groups = new Map<string, ResultsFile[]>();
  for (const { results } of entries) {
    if (results.temperature === undefined || results.temperature === null) continue;
    const key = `${results.model}|${results.temperature}`;
    groups.set(key, [...(groups.get(key) ?? []), results]);
  }
  lines.push(
    '',
    '**Gộp theo cấu hình.** "Lệch giữa các lần chạy": trung bình |điểm lần A − điểm lần B| của cùng một cặp, mọi cặp lần chạy cùng cấu hình; là mức nhiễu của chính việc bóc tách. Hai cấu hình chênh MAE ít hơn mức này thì chưa nói được cấu hình nào tốt hơn. "Thời gian / cặp": khoảng cách trung bình giữa hai cặp liên tiếp (gồm bóc tách CV và chấm Fit), các lần chạy song song nên chỉ để so tương đối.',
    '',
    '| Model | Nhiệt độ | Số lần chạy | MAE TB (thấp – cao) | Rơi LEXICAL | Lệch giữa các lần chạy (điểm / cặp) | Khác band giữa các lần | Thời gian / cặp |',
    '|---|--:|--:|--:|--:|--:|--:|--:|'
  );
  for (const runs of groups.values()) {
    const maes = runs.map((r) => metricsOf.get(r)!.mae).filter((v): v is number => v !== null);
    const fallback = runs.reduce((sum, r) => sum + metricsOf.get(r)!.fallback, 0);
    const done = runs.reduce((sum, r) => sum + Object.keys(r.pairs).length, 0);
    const noise = runToRun(runs);
    const seconds = runs.map(secondsPerPair).filter((v): v is number => v !== null);
    lines.push(
      `| ${runs[0].model} | ${runs[0].temperature} | ${runs.length} | ${maes.length ? `${mean(maes).toFixed(1)} (${Math.min(...maes).toFixed(1)} – ${Math.max(...maes).toFixed(1)})` : '—'} | ${fallback}/${done} | ${noise.meanDiff === null ? '— (cần ≥ 2 lần)' : noise.meanDiff.toFixed(1)} | ${noise.compared ? `${noise.bandChanged}/${noise.compared}` : '—'} | ${seconds.length ? `${Math.round(mean(seconds))} s` : '—'} |`
    );
  }
  lines.push('');
  return lines;
}

const judgeName = (j: JudgeConfig | undefined) => (j?.enabled ? `${j.model} t${j.temperature}` : 'không (chỉ công thức)');

/**
 * FITJ-3: các cách chấm trên CÙNG bản đóng băng (không người phán, người phán các model / nhiệt độ). Mỗi lần chạy một
 * dòng; gộp các lần cùng cấu hình để có mức lệch giữa các lần (người phán nhiệt độ > 0 mỗi lần hơi khác). "Đổi mức so
 * với công thức": số yêu cầu mà mức đáp ứng (thang phiếu chấm) khác bản không người phán.
 */
function frozenComparisonSection(
  entries: { label: string; results: ResultsFile }[],
  labels: { name: string; of: (pairId: string) => number[] | undefined }[]
): string[] {
  const formula = entries.find((e) => e.results.judge && !e.results.judge.enabled)?.results ?? null;
  const changedLevels = (results: ResultsFile) => {
    if (!formula || results === formula) return '—';
    let changed = 0;
    let total = 0;
    for (const [pairId, pair] of Object.entries(results.pairs)) {
      for (const item of pair.requirements ?? []) {
        const base = formula.pairs[pairId]?.requirements?.find((x) => x.id === item.id);
        if (!base) continue;
        const [a, b] = [engineRequirementLevel(item), engineRequirementLevel(base)];
        if (a === 'KHONG_XET' || b === 'KHONG_XET') continue;
        total++;
        if (a !== b) changed++;
      }
    }
    return total ? `${changed}/${total}` : '—';
  };
  const judgeFallback = (results: ResultsFile) =>
    Object.values(results.pairs).filter((r) => r.judgeMode === 'FALLBACK').length;
  const metricCells = (results: ResultsFile) =>
    labels.map(({ of }) => {
      const m = runMetrics(results, of);
      if (m.mae === null) return '— | — | —';
      return `${m.mae.toFixed(1)} | ${m.bias! >= 0 ? '+' : ''}${m.bias!.toFixed(1)} | ${m.spearman === null ? 'n/a' : m.spearman.toFixed(2)}`;
    });

  const lines = [
    '## So sánh cách chấm trên bản đóng băng (FITJ-3)',
    '',
    `Cùng một bản bóc tách (0 nhiễu bóc tách), chỉ khác cách chấm từng yêu cầu: công thức (\`--no-judge\`) hay người phán AI (\`--judge-model\` / \`--judge-temperature\`, prompt \`${FIT_JUDGE_PROMPT_VERSION}\`, mỗi cặp gọi 3 lần lấy trung vị). Mỗi nhóm nhãn ghi "MAE | lệch có dấu (engine − nhãn, dương = chấm cao hơn) | Spearman". "Phán lỗi": số cặp người phán không chạy được, phải dùng công thức.`,
    '',
    `| Cấu hình | Người phán | Cặp | Phán lỗi | ${labels.map((l) => `${l.name}: MAE | Lệch | Spearman`).join(' | ')} | Đổi mức so với công thức | Thời gian / cặp |`,
    `|---|---|--:|--:|${labels.map(() => '--:|--:|--:|').join('')}--:|--:|`,
  ];
  for (const { label, results } of entries) {
    const outdated = results.engineVersion !== ENGINE_VERSION ? ` ⚠️ ${results.engineVersion}` : '';
    const seconds = secondsPerPair(results);
    lines.push(
      `| ${label}${outdated} | ${results.judge ? judgeName(results.judge) : '? (file cũ)'} | ${Object.keys(results.pairs).length}/${CALIBRATION_PAIRS.length} | ${judgeFallback(results)} | ${metricCells(results).join(' | ')} | ${changedLevels(results)} | ${seconds === null ? '—' : `${Math.round(seconds)} s`} |`
    );
  }

  const groups = new Map<string, ResultsFile[]>();
  for (const { results } of entries) {
    if (!results.judge || results.engineVersion !== ENGINE_VERSION) continue;
    const key = judgeName(results.judge);
    groups.set(key, [...(groups.get(key) ?? []), results]);
  }
  lines.push(
    '',
    '**Gộp theo cấu hình người phán** (chỉ các lần chạy bằng engine hiện tại). MAE là trung bình các lần chạy (thấp – cao).',
    '',
    `| Người phán | Số lần chạy | ${labels.map((l) => `${l.name}: MAE TB (thấp – cao)`).join(' | ')} | Lệch giữa các lần chạy (điểm / cặp) | Khác band giữa các lần |`,
    `|---|--:|${labels.map(() => '--:|').join('')}--:|--:|`
  );
  for (const [name, runs] of groups) {
    const noise = runToRun(runs);
    const cells = labels.map(({ of }) => {
      const maes = runs.map((r) => runMetrics(r, of).mae).filter((v): v is number => v !== null);
      return maes.length ? `${mean(maes).toFixed(1)} (${Math.min(...maes).toFixed(1)} – ${Math.max(...maes).toFixed(1)})` : '—';
    });
    lines.push(
      `| ${name} | ${runs.length} | ${cells.join(' | ')} | ${noise.meanDiff === null ? '— (cần ≥ 2 lần)' : noise.meanDiff.toFixed(1)} | ${noise.compared ? `${noise.bandChanged}/${noise.compared}` : '—'} |`
    );
  }
  lines.push('');
  return lines;
}

/** Chỉ số của một lần chạy so với nhãn; mae null khi không cặp nào có nhãn. */
function runMetrics(results: ResultsFile, labelOf: (pairId: string) => number[] | undefined) {
  const fallback = Object.values(results.pairs).filter((r) => r.cvMode !== 'AI' || r.jdMode !== 'AI').length;
  const rows: CalibrationRow[] = CALIBRATION_PAIRS.filter((p) => results.pairs[p.pairId] && labelOf(p.pairId)?.length).map(
    (p) => ({ pairId: p.pairId, engineScore: results.pairs[p.pairId].score, humanScores: labelOf(p.pairId)! })
  );
  if (rows.length === 0) return { fallback, mae: null, bias: null, spearman: null, shownBand: null };
  const report = calibrationReport(rows, BANDS);
  return {
    fallback,
    mae: report.mae,
    bias: mean(rows.map((r) => r.engineScore - mean(r.humanScores))),
    spearman: report.spearman,
    shownBand: mean(rows.map((r) => (results.pairs[r.pairId].band === bandOf(mean(r.humanScores), BANDS) ? 1 : 0))),
  };
}

/** Khoảng cách trung bình (giây) giữa hai cặp liên tiếp được chấm xong; null khi < 2 cặp. */
function secondsPerPair(results: ResultsFile): number | null {
  const times = Object.values(results.pairs)
    .map((p) => Date.parse(p.at))
    .sort((a, b) => a - b);
  return times.length < 2 ? null : (times[times.length - 1] - times[0]) / 1000 / (times.length - 1);
}

function buildReport() {
  const ai = loadResults('AI');
  const lexical = loadResults('LEXICAL');
  const frozenResults = loadResults('FROZEN');
  const human = loadHumanRatings();
  const humanOf = (pairId: string) => {
    const scores = human.filter((r) => r.pairId === pairId).map((r) => r.score);
    return scores.length ? scores : undefined;
  };
  // Nhãn nháp tách theo đợt: 18 cặp F-17 (so được với nhãn người) và 12 ca khó FITJ-2 (chỉ có nhãn nháp).
  const draftOfBatch = (batch: 'F-17' | 'FITJ-2') => (pairId: string) => {
    const p = CALIBRATION_PAIRS.find((x) => x.pairId === pairId);
    return p && (p.batch ?? 'F-17') === batch ? [p.draftScore] : undefined;
  };
  const draftOf = (pairId: string) => {
    const p = CALIBRATION_PAIRS.find((x) => x.pairId === pairId);
    return p ? [p.draftScore] : undefined;
  };
  const raters = Array.from(new Set(human.map((r) => r.rater)));
  const f17Count = CALIBRATION_PAIRS.filter((p) => !p.batch).length;
  const hardCount = CALIBRATION_PAIRS.length - f17Count;
  const labelBlocks = (results: ResultsFile) => [
    ...metricsBlock(`So với nhãn nháp (Claude), ${f17Count} cặp F-17`, results, draftOfBatch('F-17')),
    ...(hardCount ? metricsBlock(`So với nhãn nháp (Claude), ${hardCount} ca khó FITJ-2`, results, draftOfBatch('FITJ-2')) : []),
    ...(human.length ? metricsBlock('So với nhãn người', results, humanOf) : []),
  ];

  const lines: string[] = [
    '# Hiệu chuẩn điểm Fit (F-17, FITJ)',
    '',
    '> File sinh tự động bởi `npm run metrics:fit-calibration -- --set` / `-- --frozen` / `-- --report`. Không sửa tay.',
    '',
    `Bộ dữ liệu: \`src/scripts/fit-calibration-set.ts\`, ${CALIBRATION_PAIRS.length} cặp trên ${CALIBRATION_JDS.length} JD: ${f17Count} cặp F-17 + ${hardCount} ca khó FITJ-2 (đổi stack, thiếu thâm niên, nhồi từ khoá, đổi vai trò). Engine \`${ENGINE_VERSION}\`, band: STRONG ≥ ${BANDS.STRONG}, MODERATE ≥ ${BANDS.MODERATE}, STRETCH ≥ ${BANDS.STRETCH}.`,
    '',
    '**Nguồn nhãn (đọc trước khi dùng số):**',
    '- *Nhãn nháp*: `draftScore` do **Claude** soạn cùng lúc với JD/CV, không nhìn điểm engine. Đây **không** phải nhãn người: chỉ cho biết engine có khớp với giả định khi soạn bộ dữ liệu hay không.',
    human.length
      ? `- *Nhãn người*: ${human.length} điểm từ ${raters.length} người chấm (${raters.join(', ')}), file \`fit-calibration-human-ratings.csv\`. Ca khó FITJ-2 chưa có nhãn người.`
      : '- *Nhãn người*: **chưa có**. Xuất phiếu chấm mù bằng `-- --export-sheet`, nhờ 1–2 người tuyển dụng / anh chị đi làm chấm, ghi điểm vào `fit-calibration-human-ratings.csv` rồi chạy `-- --report`.',
    '',
  ];

  for (const results of [ai, lexical]) {
    if (!results) continue;
    const done = Object.keys(results.pairs).length;
    lines.push(
      `## Bóc tách ${results.mode === 'AI' ? `bằng AI (${results.model ?? '?'}${results.temperature !== undefined && results.temperature !== null ? `, nhiệt độ ${results.temperature}` : ''})` : 'LEXICAL (dự phòng, 0 token)'}: ${done}/${CALIBRATION_PAIRS.length} cặp, FitPolicy v${results.policyVersion ?? '?'}`,
      ''
    );
    if (results.engineVersion !== ENGINE_VERSION) {
      lines.push(`> ⚠️ Kết quả chấm bằng \`${results.engineVersion}\`, engine hiện tại \`${ENGINE_VERSION}\`: chạy lại \`-- --set\`.`, '');
    }
    const fallback = Object.values(results.pairs).filter((r) => r.cvMode !== results.mode || r.jdMode !== results.mode).length;
    if (results.mode === 'AI' && fallback > 0) {
      lines.push(`> ⚠️ ${fallback} cặp có CV hoặc JD rơi về LEXICAL dù chạy chế độ AI (xem cột "Bóc tách").`, '');
    }
    lines.push(...labelBlocks(results));
  }

  if (frozenResults) {
    lines.push(
      `## Chấm trên bản bóc tách đóng băng (FITJ-2): ${Object.keys(frozenResults.pairs).length}/${CALIBRATION_PAIRS.length} cặp`,
      '',
      `Hồ sơ JD / CV bóc tách một lần bằng ${frozenResults.model ?? '?'} (nhiệt độ ${frozenResults.temperature ?? '?'}), lưu ở \`${FROZEN_PROFILES_PATH}\`, nạp lại để chấm (\`-- --frozen\`, 0 token bóc tách). Mọi thay đổi cách chấm (FITJ-3, FITJ-5) so trên bảng này, không lẫn nhiễu bóc tách.`,
      ''
    );
    if (frozenResults.engineVersion !== ENGINE_VERSION) {
      lines.push(`> ⚠️ Kết quả chấm bằng \`${frozenResults.engineVersion}\`, engine hiện tại \`${ENGINE_VERSION}\`: chạy lại \`-- --frozen\`.`, '');
    }
    lines.push(...labelBlocks(frozenResults));
  }

  const frozenVariants = loadFrozenVariants();
  const frozenEntries = [
    ...(frozenResults ? [{ label: 'theo .env', results: frozenResults }] : []),
    ...frozenVariants.map((v) => ({ label: v.variant, results: v.results })),
  ];
  if (frozenVariants.length) {
    lines.push(
      ...frozenComparisonSection(frozenEntries, [
        ...(human.length ? [{ name: `Người (${CALIBRATION_PAIRS.filter((p) => humanOf(p.pairId)).length} cặp)`, of: humanOf }] : []),
        { name: `Nháp F-17 (${f17Count})`, of: draftOfBatch('F-17') },
        ...(hardCount ? [{ name: `Nháp ca khó (${hardCount})`, of: draftOfBatch('FITJ-2') }] : []),
      ])
    );
  }

  lines.push(...requirementRatingsSection(frozenEntries));

  const variants = loadVariants();
  if (variants.length) {
    const entries = [
      ...(ai ? [{ label: 'theo .env', results: ai }] : []),
      ...variants.map((v) => ({ label: v.variant, results: v.results })),
    ];
    lines.push(
      ...(human.length
        ? comparisonSection(entries, humanOf, 'nhãn người')
        : comparisonSection(entries, draftOf, 'nhãn nháp (Claude), chưa có nhãn người'))
    );
  }

  lines.push('## Từng cặp', '');
  const header = ['Cặp', 'JD', 'Loại', 'Nhãn nháp'];
  if (human.length) header.push('Nhãn người (TB)');
  if (ai) header.push('AI: điểm / band', 'Bóc tách');
  if (lexical) header.push('LEXICAL: điểm / band');
  if (frozenResults) header.push('Đóng băng: điểm / band');
  for (const v of frozenVariants) header.push(`Đóng băng ${v.variant}`);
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
    if (frozenResults) {
      const r = frozenResults.pairs[p.pairId];
      cells.push(r ? `${r.score} ${r.band}${r.hasBlocker ? ' (blocker)' : ''}` : '—');
    }
    for (const v of frozenVariants) {
      const r = v.results.pairs[p.pairId];
      cells.push(r ? `${r.score} ${r.band}${r.judgeMode === 'FALLBACK' ? ' (phán lỗi)' : ''}` : '—');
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
    '# Phiếu chấm độ phù hợp CV – JD (F-17, FITJ-2)',
    '',
    'Cảm ơn anh/chị đã giúp chấm. Với mỗi cặp, hãy đọc JD rồi CV và cho **một điểm 0–100**: "nếu là người tuyển dụng, ứng viên này đáp ứng JD bao nhiêu phần trăm".',
    '',
    'Gợi ý thang: 75–100 rất hợp (mời phỏng vấn ngay) · 55–74 khá hợp · 35–54 còn thiếu nhiều nhưng có thể cân nhắc · 0–34 không hợp.',
    '',
    'Chấm độc lập, không trao đổi với người chấm khác. Mọi tên người, công ty là giả. Ghi điểm vào dòng `Điểm:` của từng cặp, hoặc điền thẳng vào file CSV mẫu đi kèm (`fit-calibration-human-ratings.template.csv`, cột `rater` là tên viết tắt của anh/chị).',
    '',
    'Đã chấm phiếu lần trước (18 cặp) thì chỉ cần chấm các cặp ghi **mới thêm**.',
    '',
  ];
  for (const jd of CALIBRATION_JDS) {
    lines.push(`## ${jd.id}: ${jd.title}`, '', '```text', jd.text, '```', '');
    for (const p of CALIBRATION_PAIRS.filter((x) => x.jdId === jd.id)) {
      const added = p.batch === 'FITJ-2' ? ' · mới thêm' : '';
      lines.push(`### Cặp ${p.pairId} (JD ${jd.id})${added}`, '', '```text', p.cvText, '```', '', 'Điểm: ____ / 100    Ghi chú: ______________________', '');
    }
  }
  writeFileSync(SHEET_PATH, `${lines.join('\n')}\n`);
  const template = ['pairId,rater,score,note', ...CALIBRATION_PAIRS.map((p) => `${p.pairId},,,`)].join('\n');
  writeFileSync(TEMPLATE_PATH, `${template}\n`);
  console.log(`Đã ghi ${SHEET_PATH} và ${TEMPLATE_PATH}`);
}

// ------------------------------------------------------------------ FITJ-2: phiếu chấm theo TỪNG yêu cầu
const LEVEL_GUIDE = [
  '| Mức | Khi nào |',
  '|---|---|',
  '| `DU` | CV có bằng chứng dùng thật kỹ năng / kinh nghiệm này (trong công việc, dự án), đủ số năm nếu JD đòi. |',
  '| `MOT_PHAN` | Đúng kỹ năng nhưng chưa đủ: thiếu số năm, chỉ học / dự án nhỏ, hoặc chỉ liệt kê ở mục Kỹ năng. |',
  '| `CHUYEN_DOI` | Chưa có đúng kỹ năng, nhưng có kỹ năng tương đương chuyển sang được (vd Vue.js cho yêu cầu React). |',
  '| `KHONG_CO` | Không có gì liên quan. |',
  '| `KHONG_XET` | CV không thể chứng minh có hay không (kỹ năng mềm, thái độ). Không tính vào phép so. |',
];

const csvCell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** Yêu cầu của mỗi JD lấy từ bản đóng băng: mã yêu cầu cố định nên nhãn của người chấm khớp được với kết quả engine. */
function frozenRequirements(frozen: FrozenProfilesFile, jdId: string): { id: string; rawLabel: string; necessity: string }[] {
  const requirements = (frozen.jds[jdId]?.profile.requirements ?? []) as { id: string; rawLabel?: string; necessity: string }[];
  return requirements.map((r) => ({ id: r.id, rawLabel: r.rawLabel ?? r.id, necessity: r.necessity }));
}

function exportRequirementSheet() {
  const frozen = loadFrozen();
  if (!frozen) throw new Error(`Chưa có ${FROZEN_PROFILES_PATH}: chạy --set --fresh --save-frozen trước`);
  const lines = [
    '# Phiếu chấm từng yêu cầu JD (FITJ-2)',
    '',
    'Với mỗi cặp, đọc CV rồi cho **mỗi yêu cầu của JD một mức** dưới đây. Chấm độc lập, không xem điểm của hệ thống. Ghi vào file CSV mẫu đi kèm (`fit-calibration-requirement-ratings.template.csv`): cột `rater` là tên viết tắt của anh/chị, cột `level` là một trong các mã sau. Mọi tên người, công ty là giả.',
    '',
    ...LEVEL_GUIDE,
    '',
  ];
  const csv = ['pairId,requirementId,rater,level,requirement,note'];
  for (const jd of CALIBRATION_JDS) {
    const requirements = frozenRequirements(frozen, jd.id);
    if (requirements.length === 0) continue;
    lines.push(`## ${jd.id}: ${jd.title}`, '', '```text', jd.text, '```', '', '| Mã | Yêu cầu (bản bóc tách) | Mức JD |', '|---|---|---|');
    for (const r of requirements) lines.push(`| ${r.id} | ${r.rawLabel.replace(/\|/g, '/')} | ${r.necessity} |`);
    lines.push('');
    for (const p of CALIBRATION_PAIRS.filter((x) => x.jdId === jd.id && frozen.cvs[x.pairId])) {
      lines.push(`### Cặp ${p.pairId} (JD ${jd.id})`, '', '```text', p.cvText, '```', '');
      for (const r of requirements) csv.push([p.pairId, r.id, '', '', csvCell(r.rawLabel), ''].join(','));
    }
  }
  writeFileSync(REQUIREMENT_SHEET_PATH, `${lines.join('\n')}\n`);
  writeFileSync(REQUIREMENT_TEMPLATE_PATH, `${csv.join('\n')}\n`);
  console.log(`Đã ghi ${REQUIREMENT_SHEET_PATH} và ${REQUIREMENT_TEMPLATE_PATH}`);
}

/**
 * Mục báo cáo: engine (trên bản đóng băng) đồng ý với người chấm theo từng yêu cầu tới đâu, và người chấm đồng ý với
 * nhau tới đâu (mức trần engine khó vượt). Chưa có CSV nhãn theo yêu cầu thì chỉ nhắc cách tạo.
 */
function requirementRatingsSection(frozenEntries: { label: string; results: ResultsFile }[]): string[] {
  const ratings: RequirementRating[] = existsSync(FIT_REQUIREMENT_RATINGS_PATH)
    ? parseRequirementRatings(readFileSync(FIT_REQUIREMENT_RATINGS_PATH, 'utf8'))
    : [];
  const head = ['## Theo từng yêu cầu JD (FITJ-2)', ''];
  if (ratings.length === 0) {
    return [
      ...head,
      'Chưa có nhãn theo yêu cầu. Xuất phiếu bằng `-- --export-requirement-sheet` (cần bản đóng băng), nhờ người chấm điền mức `DU / MOT_PHAN / CHUYEN_DOI / KHONG_CO / KHONG_XET` cho từng yêu cầu, lưu thành `fit-calibration-requirement-ratings.csv` rồi chạy `-- --report`.',
      '',
    ];
  }
  const fmt = (a: ReturnType<typeof requirementAgreement>) =>
    `${a.n} | ${pct(a.exact)} | ${pct(a.withinOne)} | ${a.kappa === null ? 'n/a' : a.kappa.toFixed(2)} | ${a.skipped}`;
  const lines = [
    ...head,
    'Thang thứ bậc: KHONG_CO < CHUYEN_DOI < MOT_PHAN < DU; yêu cầu một bên ghi KHONG_XET thì bỏ khỏi phép so. Kappa có trọng số bậc hai: 1 = trùng hoàn toàn, 0 = như đoán ngẫu nhiên.',
    '',
    '| So sánh | Số yêu cầu | Cùng mức | Lệch ≤ 1 bậc | Kappa | Bỏ (KHONG_XET) |',
    '|---|--:|--:|--:|--:|--:|',
  ];
  const raters = Array.from(new Set(ratings.map((r) => r.rater)));
  const levelOf = (rater: string, pairId: string, requirementId: string) =>
    ratings.find((r) => r.rater === rater && r.pairId === pairId && r.requirementId === requirementId)?.level;
  // FITJ-3: một dòng mỗi cách chấm trên bản đóng băng (công thức / người phán), để biết người phán có sát người hơn không.
  for (const { label, results } of frozenEntries) {
    for (const rater of raters) {
      const pairs: { a: RequirementLevel; b: RequirementLevel }[] = [];
      for (const r of ratings.filter((x) => x.rater === rater)) {
        const item = results.pairs[r.pairId]?.requirements?.find((x) => x.id === r.requirementId);
        if (item) pairs.push({ a: engineRequirementLevel(item), b: r.level });
      }
      lines.push(`| Engine (đóng băng, ${label}) ↔ ${rater} | ${fmt(requirementAgreement(pairs))} |`);
    }
  }
  for (let i = 0; i < raters.length; i++) {
    for (let j = i + 1; j < raters.length; j++) {
      const pairs: { a: RequirementLevel; b: RequirementLevel }[] = [];
      for (const r of ratings.filter((x) => x.rater === raters[i])) {
        const other = levelOf(raters[j], r.pairId, r.requirementId);
        if (other) pairs.push({ a: r.level, b: other });
      }
      lines.push(`| ${raters[i]} ↔ ${raters[j]} (giữa người chấm) | ${fmt(requirementAgreement(pairs))} |`);
    }
  }
  return [...lines, ''];
}

const argValue = (args: string[], name: string): string | null => {
  const index = args.indexOf(name);
  if (index < 0) return null;
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${name} cần một giá trị`);
  return value;
};

/**
 * FITJ-1: --model / --temperature ghi đè cấu hình bóc tách CV/JD cho LẦN CHẠY NÀY (sửa AppEnv đã đăng ký trong
 * container, provider đọc lúc gọi; .env không đổi). Trả tên biến thể để ghi file kết quả riêng, null = theo .env.
 * --tag lan2: chạy lại CÙNG cấu hình vào file khác, để đo mức lệch giữa các lần chạy.
 */
export function applyExtractionOverride(args: string[], env: AppEnv = container.resolve<AppEnv>('AppEnv')): string | null {
  const model = argValue(args, '--model');
  const temperatureArg = argValue(args, '--temperature');
  const tag = argValue(args, '--tag');
  if (model === null && temperatureArg === null) {
    if (tag !== null) throw new Error('--tag chỉ dùng cùng --model / --temperature');
    return null;
  }
  if (model !== null && !/^[a-z0-9.-]+$/i.test(model)) throw new Error('--model chỉ gồm chữ, số, dấu chấm, gạch ngang');
  if (tag !== null && !/^[a-z0-9-]+$/.test(tag)) throw new Error('--tag chỉ gồm chữ thường, số, gạch ngang');
  if (temperatureArg !== null) {
    const temperature = Number(temperatureArg);
    if (Number.isNaN(temperature) || temperature < 0 || temperature > 2) throw new Error('--temperature phải trong 0..2');
    env.GEMINI_EXTRACTION_TEMPERATURE = temperature;
  }
  if (model !== null) env.GEMINI_EXTRACTION_MODEL = model;
  const used = extractionConfig(env);
  return `${used.model}-t${used.temperature}${tag ? `-${tag}` : ''}`;
}

/**
 * FITJ-3: --no-judge / --judge-model / --judge-temperature ghi đè người phán cho LẦN CHẤM ĐÓNG BĂNG NÀY (sửa AppEnv đã
 * đăng ký trong container; FitRequirementJudge và provider đọc lúc gọi; .env không đổi). Trả tên biến thể để ghi file
 * kết quả riêng, null = theo .env. --tag lan2: chạy lại cùng cấu hình vào file khác, để đo mức lệch giữa các lần.
 */
export function applyJudgeOverride(args: string[], env: AppEnv = container.resolve<AppEnv>('AppEnv')): string | null {
  const noJudge = args.includes('--no-judge');
  const model = argValue(args, '--judge-model');
  const temperatureArg = argValue(args, '--judge-temperature');
  const tag = argValue(args, '--tag');
  if (tag !== null && !/^[a-z0-9-]+$/.test(tag)) throw new Error('--tag chỉ gồm chữ thường, số, gạch ngang');
  const suffix = tag ? `-${tag}` : '';
  if (noJudge) {
    if (model !== null || temperatureArg !== null) throw new Error('--no-judge không dùng cùng --judge-model / --judge-temperature');
    env.FIT_JUDGE_ENABLED = false;
    return `nojudge${suffix}`;
  }
  if (model === null && temperatureArg === null) {
    if (tag !== null) throw new Error('--tag chỉ dùng cùng --no-judge / --judge-model / --judge-temperature');
    return null;
  }
  if (model !== null && !/^[a-z0-9.-]+$/i.test(model)) throw new Error('--judge-model chỉ gồm chữ, số, dấu chấm, gạch ngang');
  if (temperatureArg !== null) {
    const temperature = Number(temperatureArg);
    if (Number.isNaN(temperature) || temperature < 0 || temperature > 2) throw new Error('--judge-temperature phải trong 0..2');
    env.GEMINI_FIT_JUDGE_TEMPERATURE = temperature;
  }
  if (model !== null) env.GEMINI_FIT_JUDGE_MODEL = model;
  env.FIT_JUDGE_ENABLED = true;
  const used = judgeConfig(env);
  return `judge-${used.model}-t${used.temperature}${suffix}`;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--export-sheet')) return exportSheet();
  if (args.includes('--export-requirement-sheet')) return exportRequirementSheet();
  if (args.includes('--report')) return buildReport();
  if (args.includes('--frozen')) {
    await runFrozen(applyJudgeOverride(args), args.includes('--save-inputs'));
    return buildReport();
  }
  if (args.includes('--set')) {
    const variant = applyExtractionOverride(args);
    if (variant && args.includes('--lexical')) throw new Error('--model / --temperature chỉ dùng với chế độ AI');
    await runSet(args.includes('--lexical') ? 'LEXICAL' : 'AI', args.includes('--fresh'), variant, args.includes('--save-frozen'));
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
