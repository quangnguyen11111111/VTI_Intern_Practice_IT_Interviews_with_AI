// Tác dụng: `npm run metrics:fit-calibration`: so điểm Fit với cặp CV–JD đã gán nhãn.
// Must load before any tsyringe-decorated module.
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { getEnv } from '../config/env';
import { container } from '../config/di';
import { FitAssessmentService } from '../services/fit/FitAssessmentService';
import { compute } from '../services/fit/FitEngine';
import { calibrationReport, CalibrationRow } from '../services/fit/FitCalibration';

dotenv.config();

// Usage: npm run metrics:fit-calibration -- <pairs.json>
// pairs.json (see docs/metrics/fit-calibration-pairs.example.json): CV–JD pairs already uploaded
// through the app, each scored 0–100 independently by 2–3 raters. Re-runs the CURRENT published
// FitPolicy + engine on the stored profiles, so the report shows what a policy change would do.
interface PairFile {
  pairs: { pairId: string; userId: string; candidateProfileId: string; jobProfileId: string; humanScores: number[] }[];
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

async function run() {
  const path = process.argv[2];
  if (!path) {
    console.error('Thiếu đường dẫn file cặp CV–JD. Ví dụ: npm run metrics:fit-calibration -- docs/metrics/fit-calibration-pairs.json');
    process.exit(1);
  }
  const file = JSON.parse(readFileSync(path, 'utf8')) as PairFile;

  try {
    await mongoose.connect(getEnv().MONGODB_URI);
    const service = container.resolve(FitAssessmentService);

    const rows: CalibrationRow[] = [];
    let bands = { STRONG: 75, MODERATE: 55, STRETCH: 35 };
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

run().catch((error) => {
  console.error('Hiệu chỉnh FitEngine thất bại:', error);
  process.exit(1);
});
