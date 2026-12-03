// Tác dụng: Kiểm thử F-17.1: bóc tách JD dự phòng (LEXICAL) nhận mục "Yêu cầu bắt buộc:" / "Ưu tiên:" viết dạng tiêu đề
//   + gạch đầu dòng (`jdHeadingNecessity`), và qua HTTP thật: CV khác hẳn không còn được STRONG với JD đó.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'f171_sections_access_secret_key_at_least_32_chars_1';
  process.env.JWT_REFRESH_SECRET = 'f171_sections_refresh_secret_key_at_least_32_chars_2';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
  process.env.DAILY_INTAKE_QUOTA = '100';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import SkillNode from '../../src/models/skill-node.model';
import { generateAuthTokens } from '../../src/utils/token';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';
import { jdHeadingNecessity } from '../../src/services/intake/DocumentExtractionService';
import { seedFitPolicy } from '../../src/seeds/fit-policy.seed';
import { container } from 'tsyringe';
import { SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';

describe('jdHeadingNecessity (F-17.1)', () => {
  it('nhận tiêu đề mục bắt buộc / ưu tiên, có hoặc không có dấu ":"', () => {
    expect(jdHeadingNecessity('Yêu cầu bắt buộc:')).toBe('MUST');
    expect(jdHeadingNecessity('YÊU CẦU CÔNG VIỆC')).toBe('MUST');
    expect(jdHeadingNecessity('Requirements:')).toBe('MUST');
    expect(jdHeadingNecessity('Ưu tiên:')).toBe('NICE');
    expect(jdHeadingNecessity('Yêu cầu ưu tiên:')).toBe('NICE');
    expect(jdHeadingNecessity('Nice to have')).toBe('NICE');
  });

  it('tiêu đề mục khác có ":" thì đóng mục; câu thường và gạch đầu dòng không phải tiêu đề', () => {
    expect(jdHeadingNecessity('Quyền lợi:')).toBeNull();
    expect(jdHeadingNecessity('Mô tả công việc:')).toBeNull();
    expect(jdHeadingNecessity('- Phân tích yêu cầu, thiết kế test case')).toBeUndefined();
    expect(jdHeadingNecessity('Công ty: Công ty phần mềm Sao Mai')).toBeUndefined();
    expect(jdHeadingNecessity('Tối thiểu 2 năm kinh nghiệm')).toBeUndefined();
    expect(jdHeadingNecessity('Có khả năng làm việc độc lập và chịu áp lực công việc cao.')).toBeUndefined();
  });
});

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await mongoose.connection.db!.dropDatabase();
  await SkillNode.insertMany([
    { code: 'REACT', name: { en: 'React', vi: 'React' }, kind: 'FRAMEWORK', aliases: ['react', 'reactjs'] },
    { code: 'TYPESCRIPT', name: { en: 'TypeScript', vi: 'TypeScript' }, kind: 'LANGUAGE', aliases: ['typescript'] },
    { code: 'JEST', name: { en: 'Jest', vi: 'Jest' }, kind: 'TOOL', aliases: ['jest'] },
    { code: 'NEXTJS', name: { en: 'Next.js', vi: 'Next.js' }, kind: 'FRAMEWORK', aliases: ['next.js', 'nextjs'] },
    { code: 'JAVA', name: { en: 'Java', vi: 'Java' }, kind: 'LANGUAGE', aliases: ['java'] },
    { code: 'SPRING_BOOT', name: { en: 'Spring Boot', vi: 'Spring Boot' }, kind: 'FRAMEWORK', aliases: ['spring boot'] },
  ]);
  // SkillNormalizer là singleton, còn cache id kỹ năng của test trước (DB vừa bị xoá).
  container.resolve(SkillNormalizer).invalidateCache();
  const log = console.log;
  console.log = () => {};
  await seedFitPolicy();
  console.log = log;
  // Luồng LEXICAL (0 token), giống khi Gemini lỗi.
  vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockRejectedValue(new Error('F-17.1 test: no AI'));
});

const JD = `Vị trí: Senior Frontend Engineer

Mô tả công việc:
- Phát triển ứng dụng web ngân hàng số.

Yêu cầu bắt buộc:
- Tối thiểu 5 năm kinh nghiệm với ReactJS.
- Thành thạo TypeScript.
- Viết test với Jest.

Ưu tiên:
- Next.js, server-side rendering.

Quyền lợi:
- Lương tháng 13.`;

async function authFor() {
  const user = await User.create({
    email: `f171-${new mongoose.Types.ObjectId()}@example.com`,
    passwordHash: 'not-used',
    fullName: 'F17.1 Tester',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    cvConsentAt: new Date(),
    credentialVersion: 0,
  });
  return `Bearer ${generateAuthTokens(user._id.toString(), 'CANDIDATE').accessToken}`;
}

describe('LEXICAL JD theo tiêu đề mục (F-17.1, qua HTTP)', () => {
  it('gạch đầu dòng dưới "Yêu cầu bắt buộc:" là MUST, dưới "Ưu tiên:" là NICE', async () => {
    const auth = await authFor();
    const res = await request(app).post('/api/v1/intake/jd').set('Authorization', auth).send({ text: JD }).expect(201);
    expect(res.body.data.extractionMode).toBe('LEXICAL');
    const byLabel = (needle: string) =>
      res.body.data.requirements.find((r: { rawLabel: string }) => r.rawLabel.includes(needle));
    expect(byLabel('ReactJS').necessity).toBe('MUST');
    expect(byLabel('TypeScript').necessity).toBe('MUST');
    expect(byLabel('Jest').necessity).toBe('MUST');
    expect(byLabel('Next.js').necessity).toBe('NICE');
  });

  it('dev Java backend không còn được STRONG với JD Senior Frontend (trước F-17.1: 81 STRONG)', async () => {
    const auth = await authFor();
    const jd = await request(app).post('/api/v1/intake/jd').set('Authorization', auth).send({ text: JD }).expect(201);
    const cvText = `Đặng Văn Hùng - Backend Developer

Kinh nghiệm làm việc
Backend Developer tại Công ty Tài chính Kim Long (2018 - nay). Phát triển API thanh toán bằng Java Spring Boot.

Kỹ năng
Java, Spring Boot

Học vấn
Đại học Giao thông Vận tải, ngành Công nghệ thông tin, tốt nghiệp 2017.`;
    const cv = await request(app).post('/api/v1/intake/cv').set('Authorization', auth).send({ text: cvText }).expect(201);
    const fit = await request(app)
      .post('/api/v1/fit-assessments')
      .set('Authorization', auth)
      .send({ candidateProfileId: cv.body.data._id, jobProfileId: jd.body.data._id })
      .expect(201);
    expect(fit.body.data.band).toBe('MISMATCH');
    expect(fit.body.data.score).toBeLessThan(35);
  });
});
