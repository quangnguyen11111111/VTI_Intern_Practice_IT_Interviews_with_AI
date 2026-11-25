// Tác dụng: `npm run db:seed`: xoá sạch và seed lại các collection.
// Must load before any tsyringe-decorated module (e.g. SkillNormalizer used by skill-node.seed).
import 'reflect-metadata';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { seedUsers } from './user.seed';
import { seedRoles } from './role.seed';
import { seedLevels } from './level.seed';
import { seedTechnologies } from './technology.seed';
import { seedSystemPrompts } from './system-prompt.seed';
import { seedSkillNodes } from './skill-node.seed';
import { seedFitPolicy } from './fit-policy.seed';
import { seedQuestionBank } from './question-bank.seed';
import { seedCuratedQuestionBank } from './question-bank-curated.seed';
import { seedInterviewBlueprints } from './interview-blueprint.seed';

dotenv.config();

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/it-interview-ai';

const runSeeder = async () => {
  try {
    console.log(' Đang kết nối Database...');
    await mongoose.connect(MONGO_URI);
    console.log(' Đã kết nối Database');

    console.log('====================================');
    // Chạy tuần tự các seeder
    await seedUsers();
    await seedLevels();
    await seedRoles();
    await seedTechnologies(); // Chạy sau role để lấy ID của role
    await seedSystemPrompts();
    await seedSkillNodes();
    await seedFitPolicy();
    await seedQuestionBank(); // cau template -> DRAFT
    const curated = await seedCuratedQuestionBank(); // C2: 45 cau bien soan + cau mo dau, PUBLISHED
    console.log(`✅ Ngân hàng câu hỏi biên soạn: thêm ${curated.inserted}, cập nhật ${curated.updated}, giữ nguyên ${curated.unchanged}`);
    if (curated.skipped.length) console.warn('⚠️  Bỏ qua:', curated.skipped.join('; '));
    await seedInterviewBlueprints();
    console.log('====================================');

    console.log(' Đã hoàn tất toàn bộ quá trình Seed!');
  } catch (error) {
    console.error(' Quá trình Seed thất bại:', error);
  } finally {
    await mongoose.disconnect();
    console.log(' Đã ngắt kết nối Database');
    process.exit(0); // Bắt buộc thoát chương trình sau khi chạy xong
  }
};

runSeeder();
