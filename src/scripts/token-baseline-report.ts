// Tác dụng: `npm run metrics:token-baseline`: đọc ProviderUsageAttempt, ghi báo cáo token.
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { getEnv } from '../config/env';
import { OperationRecordModel } from '../models/operation-record.model';
import { ProviderUsageAttemptModel } from '../models/provider-usage-attempt.model';
import { InterviewSessionModel } from '../models/interview-session.model';
import { formatTokenBaselineTable, TokenBaselineRow } from './token-baseline-format';

dotenv.config();

const SAMPLE_SIZE = 10;
const OUTPUT_PATH = 'docs/metrics/token-baseline.md';

// P0-7: must run against a database that already holds the 10 fixed-scenario
// sessions referenced in docs/metrics/token-baseline.md BEFORE any of
// P0-1/P0-2/P0-6 (prompt/model/maxOutputTokens changes) ships, or there is
// nothing left to compare the "after" numbers against.
async function collectOutboxRows(): Promise<TokenBaselineRow[]> {
  // ANSWER_TURN (luot hoi thoai) khong co ProviderUsageAttempt rieng; token probe nam o session.metadata.
  // ABANDON_SESSION (M2, bo phien) khong goi AI.
  const operations = await OperationRecordModel.find({ status: 'SUCCEEDED', action: { $nin: ['ANSWER_TURN', 'ABANDON_SESSION'] } })
    .sort({ updatedAt: -1 })
    .limit(SAMPLE_SIZE)
    .lean();

  const rows: TokenBaselineRow[] = [];
  for (const operation of operations) {
    const attempt = await ProviderUsageAttemptModel.findOne({
      operationId: operation._id,
      status: 'SUCCEEDED',
    }).sort({ attempt: -1 }).lean();
    if (!attempt?.usage || operation.action === 'ANSWER_TURN' || operation.action === 'ABANDON_SESSION') continue;
    rows.push({
      sessionId: operation.targetId.toString(),
      flow: 'OUTBOX',
      action: operation.action,
      promptTokens: attempt.usage.promptTokens,
      candidatesTokens: attempt.usage.candidatesTokens,
      totalTokens: attempt.usage.totalTokens,
      capturedAt: (attempt.finishedAt ?? operation.updatedAt).toISOString(),
    });
  }
  return rows;
}

async function collectLegacyRows(): Promise<TokenBaselineRow[]> {
  const sessions = await InterviewSessionModel.find({ 'metadata.totalTokens': { $gt: 0 } })
    .sort({ updatedAt: -1 })
    .limit(SAMPLE_SIZE)
    .lean();

  return sessions.map((session) => ({
    sessionId: session._id.toString(),
    flow: 'LEGACY' as const,
    action: session.status === 'IN_PROGRESS' ? 'GENERATE_QUESTIONS' as const : 'EVALUATE_ANSWERS' as const,
    promptTokens: session.metadata?.promptTokens ?? 0,
    candidatesTokens: session.metadata?.candidatesTokens ?? 0,
    totalTokens: session.metadata?.totalTokens ?? 0,
    capturedAt: session.updatedAt.toISOString(),
  }));
}

async function run() {
  try {
    console.log('Đang kết nối Database...');
    await mongoose.connect(getEnv().MONGODB_URI);
    console.log('Đã kết nối Database');

    const rows = [...(await collectOutboxRows()), ...(await collectLegacyRows())]
      .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))
      .slice(0, SAMPLE_SIZE);

    const table = formatTokenBaselineTable(rows);
    console.log(table);
    console.log(`\nGhi thủ công kết quả trên vào ${OUTPUT_PATH} (bảng "Baseline") trước khi merge bất kỳ thay đổi nào ảnh hưởng token.`);
  } catch (error) {
    console.error('Thu thập token baseline thất bại:', error);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

run();
