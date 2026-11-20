// Tác dụng: `npm run db:fix-question-wording`: sửa câu seed bị lặp tên công nghệ (không xoá dữ liệu).
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { getEnv } from '../config/env';
import QuestionBankItem from '../models/question-bank-item.model';
import { buildVariant, QUESTION_BANK_TECHS } from '../seeds/question-bank.seed';

dotenv.config();

// Sua cau CURATED da seed bi lap ten cong nghe (vd "... event loop trong Node.js trong Node.js").
// seedQuestionBank bo qua khi da co du lieu, nen DB cu khong tu duoc sua. Script nay KHONG xoa gi:
// chi cap nhat content/modelAnswer cua cau van con lap (cau admin da tu sua tay thi giu nguyen).
// Cac phien phong van cu giu nguyen cau hoi da hoi (InterviewQuestion la ban sao).
// Chay: npm run db:fix-question-wording            (xem truoc, khong ghi)
//       npm run db:fix-question-wording -- --apply (ghi vao DB)

const TIERS = ['FRESHER', 'JUNIOR', 'SENIOR'] as const;
const count = (text: string, term: string) => (text ?? '').toLowerCase().split(term.toLowerCase()).length - 1;

async function main() {
  const apply = process.argv.includes('--apply');
  await mongoose.connect(getEnv().MONGODB_URI);
  let checked = 0;
  let fixed = 0;
  for (const tech of QUESTION_BANK_TECHS) {
    for (const [index, concept] of tech.concepts.entries()) {
      for (const tier of TIERS) {
        const variant = buildVariant(tech, concept, index, tier);
        const item = await QuestionBankItem.findOne({ code: variant.code, source: 'CURATED' }).select('content').lean();
        if (!item) continue;
        checked += 1;
        const duplicated =
          count(item.content.vi, tech.labelVi) > Math.max(1, count(concept.vi, tech.labelVi)) ||
          count(item.content.en, tech.labelEn) > Math.max(1, count(concept.en, tech.labelEn));
        if (!duplicated) continue;
        fixed += 1;
        console.log(`${variant.code}\n  - ${item.content.vi}\n  + ${variant.content.vi}`);
        if (apply) {
          await QuestionBankItem.updateOne(
            { _id: item._id },
            { $set: { content: variant.content, modelAnswer: variant.modelAnswer }, $inc: { version: 1 } }
          );
        }
      }
    }
  }
  console.log(`\nDa kiem tra ${checked} cau, ${fixed} cau bi lap ten cong nghe. ${apply ? 'Da cap nhat.' : 'Chua ghi (them --apply de ghi).'}`);
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error('Loi khi sua cau hoi:', error instanceof Error ? error.message : error);
  await mongoose.disconnect();
  process.exit(1);
});
