// Tác dụng: `npm run db:apply-curated-bank`: áp ngân hàng câu hỏi biên soạn (C2) vào DB đang có mà không xoá
//   dữ liệu: câu template cũ (mã Q-...) PUBLISHED → DRAFT, upsert 45 câu biên soạn + câu mở đầu (mã QC-...).
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { getEnv } from '../config/env';
import QuestionBankItem from '../models/question-bank-item.model';
import { seedCuratedQuestionBank } from '../seeds/question-bank-curated.seed';
import { CURATED_QUESTIONS } from '../seeds/question-bank-curated.data';

dotenv.config();

// Chay: npm run db:apply-curated-bank            (xem truoc, khong ghi)
//       npm run db:apply-curated-bank -- --apply (ghi vao DB)
// Cac phien phong van cu khong bi anh huong: InterviewQuestion la ban sao cau hoi tai thoi diem hoi.

async function main() {
  const apply = process.argv.includes('--apply');
  await mongoose.connect(getEnv().MONGODB_URI);
  const templateFilter: Record<string, unknown> = { code: { $regex: '^Q-' }, status: 'PUBLISHED' };
  const templates = await QuestionBankItem.countDocuments(templateFilter);
  const existingCurated = await QuestionBankItem.countDocuments({ code: { $regex: '^QC-' } });
  console.log(`Câu template đang PUBLISHED (sẽ chuyển DRAFT): ${templates}`);
  console.log(`Câu biên soạn trong dữ liệu: ${CURATED_QUESTIONS.length} (+ câu mở đầu); đã có trong DB: ${existingCurated}`);
  if (!apply) {
    console.log('\nChưa ghi gì. Thêm --apply để ghi vào DB.');
    await mongoose.disconnect();
    return;
  }
  const retired = await QuestionBankItem.updateMany(templateFilter, { $set: { status: 'DRAFT' }, $inc: { version: 1 } });
  const result = await seedCuratedQuestionBank();
  console.log(`Đã chuyển ${retired.modifiedCount} câu template sang DRAFT.`);
  console.log(`Câu biên soạn: thêm ${result.inserted}, cập nhật ${result.updated}, giữ nguyên ${result.unchanged}.`);
  if (result.skipped.length) console.warn('Bỏ qua:', result.skipped.join('; '));
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error('Lỗi khi áp ngân hàng câu hỏi:', error instanceof Error ? error.message : error);
  await mongoose.disconnect();
  process.exit(1);
});
