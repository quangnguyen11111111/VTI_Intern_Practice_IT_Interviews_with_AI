// Tác dụng: `npm run metrics:selection-experiment`: chạy thực nghiệm P6-B so sánh RANDOM / FIXED / ADAPTIVE trên ứng
//   viên mô phỏng, ghi báo cáo `docs/metrics/selection-strategy-experiment.md` và số liệu thô `.json`. 0 token, không DB.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục "Thực nghiệm chọn câu hỏi")
 * → Gọi tới: selection-experiment/harness.ts `runExperiment`, `buildExperimentReport`.
 * Chạy:
 *   npm run metrics:selection-experiment                                  (mặc định 50 ứng viên × 3 buổi × 20 lần lặp)
 *   npm run metrics:selection-experiment -- --candidates 20 --repeats 5   (chạy thử nhanh)
 */
import 'reflect-metadata';
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildExperimentReport, DEFAULT_OPTIONS, runExperiment } from './selection-experiment/harness';

const argNumber = (name: string, fallback: number) => {
  const index = process.argv.indexOf(name);
  const value = index >= 0 ? Number(process.argv[index + 1]) : NaN;
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

const options = {
  ...DEFAULT_OPTIONS,
  candidates: argNumber('--candidates', DEFAULT_OPTIONS.candidates),
  sessions: argNumber('--sessions', DEFAULT_OPTIONS.sessions),
  repeats: argNumber('--repeats', DEFAULT_OPTIONS.repeats),
};
const started = Date.now();
const result = runExperiment(options);
mkdirSync('docs/metrics', { recursive: true });
writeFileSync('docs/metrics/selection-strategy-experiment.md', buildExperimentReport(result));
writeFileSync('docs/metrics/selection-strategy-experiment.json', JSON.stringify(result, null, 2));
console.log(`Xong trong ${Date.now() - started} ms → docs/metrics/selection-strategy-experiment.md`);
