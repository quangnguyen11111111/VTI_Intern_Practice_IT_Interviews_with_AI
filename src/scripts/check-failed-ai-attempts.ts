// Tác dụng: script gỡ lỗi, in ra lần gọi AI (ProviderUsageAttempt) và thao tác (OperationRecord)
// bị FAILED gần nhất để xem nguyên nhân. Chạy: npx tsx src/scripts/check-failed-ai-attempts.ts
import mongoose from 'mongoose';
import { getEnv } from '../config/env';
import { ProviderUsageAttemptModel } from '../models/provider-usage-attempt.model';

async function run() {
  await mongoose.connect(getEnv().MONGODB_URI);
  const attempt = await ProviderUsageAttemptModel.find({ status: 'FAILED' })
    .sort({ createdAt: -1 })
    .limit(1)
    .lean();
  console.log('Latest FAILED attempt:', attempt);

  const ops = await mongoose.connection.collection('operationrecords').find({ status: 'FAILED' }).sort({ createdAt: -1 }).limit(1).toArray();
  console.log('Latest FAILED operation:', ops);

  await mongoose.disconnect();
}

run().catch(console.error);
