// Tác dụng: Kiểm thử cache kết quả bóc tách CV theo hash.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'intake_cache_access_secret_key_at_least_32_chars_1';
  process.env.JWT_REFRESH_SECRET = 'intake_cache_refresh_secret_key_at_least_32_chars_2';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import SkillNode from '../../src/models/skill-node.model';
import CandidateProfile from '../../src/models/candidate-profile.model';
import { generateAuthTokens } from '../../src/utils/token';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';
import { PdfParser } from '../../src/utils/parsers/PdfParser';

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
  await Promise.all([
    User.deleteMany({}),
    SkillNode.deleteMany({}),
    CandidateProfile.deleteMany({}),
  ]);
  await SkillNode.create({
    code: 'REACT',
    name: { en: 'React', vi: 'React' },
    kind: 'FRAMEWORK',
  });
});

const createCandidate = async () => {
  const user = await User.create({
    email: 'cache-candidate@example.com',
    passwordHash: 'not-used',
    fullName: 'Cache Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    cvConsentAt: new Date(),
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return { user, authorization: `Bearer ${accessToken}` };
};

// A realistic-looking CV body: >=200 non-whitespace chars and at least two
// recognizable section headers so ParseQualityGuard accepts it (see
// src/services/intake/ParseQualityGuard.ts).
const SAMPLE_CV_TEXT = `
Kinh nghiệm làm việc
Backend Engineer tại Công ty ABC (2021-2024). Phát triển và vận hành các dịch vụ
Node.js, thiết kế API REST, tối ưu hiệu năng truy vấn cơ sở dữ liệu, và phối hợp
với nhóm QA để đảm bảo chất lượng phần mềm trước khi phát hành.

Kỹ năng
JavaScript, TypeScript, Node.js, Express, MongoDB, Docker, Git.

Học vấn
Đại học Bách Khoa, Kỹ thuật phần mềm, tốt nghiệp 2021.
`.trim();

// MockAiProvider trả `{}` cho CV (không kỹ năng/kinh nghiệm/học vấn) nên giờ bị chặn CV_NO_CONTENT;
// giả lập một bản trích xuất AI tối thiểu nhưng hợp lệ.
const MOCK_CV_EXTRACTION = {
  data: {
    documentType: 'CV',
    educations: [{ degree: 'Kỹ sư', field: 'Kỹ thuật phần mềm', graduationYear: 2021 }],
  },
  audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
};

describe('P1-8 candidate profile cache keyed by sourceHash (real HTTP API)', () => {
  it('re-uploading the exact same CV text does not create a second CandidateProfile nor call the AI provider again', async () => {
    const extractSpy = vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValue(MOCK_CV_EXTRACTION);
    const { authorization } = await createCandidate();

    const first = await request(app)
      .post('/api/v1/intake/cv')
      .set('Authorization', authorization)
      .send({ text: SAMPLE_CV_TEXT })
      .expect(201);

    const second = await request(app)
      .post('/api/v1/intake/cv')
      .set('Authorization', authorization)
      .send({ text: SAMPLE_CV_TEXT })
      .expect(201);

    expect(second.body.data._id).toBe(first.body.data._id);
    expect(
      await CandidateProfile.countDocuments(),
      'P1-8 contract: identical sourceHash must reuse the cached profile, not insert a new one'
    ).toBe(1);
    expect(
      extractSpy,
      'P1-8 contract: cache hit must short-circuit before the AI provider is invoked a second time'
    ).toHaveBeenCalledTimes(1);
  });

  it('uploading CV text that differs even slightly produces a distinct profile (cache is content-addressed, not label-addressed)', async () => {
    vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValue(MOCK_CV_EXTRACTION);
    const { authorization } = await createCandidate();

    const first = await request(app)
      .post('/api/v1/intake/cv')
      .set('Authorization', authorization)
      .send({ text: SAMPLE_CV_TEXT })
      .expect(201);

    const second = await request(app)
      .post('/api/v1/intake/cv')
      .set('Authorization', authorization)
      .send({ text: `${SAMPLE_CV_TEXT}\nChứng chỉ: AWS Certified Developer.` })
      .expect(201);

    expect(second.body.data._id).not.toBe(first.body.data._id);
    expect(await CandidateProfile.countDocuments()).toBe(2);
  });
});

describe('P1 CV scan ảnh (no text layer) is rejected before any AI call', () => {
  it('rejects a scanned/no-text-layer PDF with CV_NO_TEXT_LAYER guidance and never calls the AI provider', async () => {
    const parser = vi.spyOn(PdfParser.prototype, 'parse').mockResolvedValueOnce('   \n\n   ');
    const extractSpy = vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValue(MOCK_CV_EXTRACTION);
    const { authorization } = await createCandidate();

    const response = await request(app)
      .post('/api/v1/intake/cv')
      .set('Authorization', authorization)
      .attach('cvFile', Buffer.from('%PDF-1.7 scanned image fixture'), {
        filename: 'scanned.pdf',
        contentType: 'application/pdf',
      })
      .expect(422);

    expect(parser).toHaveBeenCalledOnce();
    expect(response.body.code).toBe('CV_NO_TEXT_LAYER');
    expect(response.body.message).toMatch(/ảnh scan|PDF có text|dán nội dung/i);
    expect(
      extractSpy,
      'CV_NO_TEXT_LAYER must fail closed before any AI provider call'
    ).not.toHaveBeenCalled();
    expect(await CandidateProfile.countDocuments()).toBe(0);
  });
});
