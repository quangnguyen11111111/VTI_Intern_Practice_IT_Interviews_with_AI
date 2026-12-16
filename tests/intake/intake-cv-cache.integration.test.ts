// Tác dụng: Kiểm thử cache kết quả bóc tách CV/JD theo hash; sửa hồ sơ (PATCH) không làm mất cache (P6-14).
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
import JobRequirementProfile from '../../src/models/job-requirement-profile.model';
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
    JobRequirementProfile.deleteMany({}),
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

const SAMPLE_JD_TEXT = `Mô tả công việc
Frontend developer cho sản phẩm thương mại điện tử, xây dựng giao diện web.
Yêu cầu
ReactJS bắt buộc, tối thiểu 1 năm kinh nghiệm.
Quyền lợi
Lương tháng 13, bảo hiểm sức khoẻ.`;

const MOCK_JD_EXTRACTION = {
  data: {
    documentType: 'JD',
    domain: 'ecommerce',
    employmentType: 'full-time',
    location: null,
    requirements: [{ rawLabel: 'ReactJS 1 năm', skillCodes: ['REACT'], necessity: 'MUST', minYears: 1, category: 'TECH' }],
    responsibilities: [],
    benefits: [],
    unmappedTerms: [],
  },
  audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
};

// P6-14: bước xác nhận ở /setup luôn PATCH hồ sơ; trước đây PATCH ghi đè sourceHash (kèm giờ) nên tải lại
// đúng tài liệu cũ không bao giờ trúng cache và lần nào cũng gọi AI.
describe('P6-14 sửa hồ sơ rồi tải lại đúng tài liệu vẫn trúng cache bóc tách', () => {
  it('CV: PATCH kỹ năng → tải lại cùng chữ trả đúng hồ sơ đã sửa, không gọi AI lần hai', async () => {
    const extractSpy = vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValue(MOCK_CV_EXTRACTION);
    const { authorization } = await createCandidate();
    const react = await SkillNode.findOne({ code: 'REACT' }).lean();

    const first = await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: SAMPLE_CV_TEXT }).expect(201);
    const original = await CandidateProfile.findById(first.body.data._id).lean();
    expect(original!.editHash ?? null).toBeNull();

    const skills = [{ skillId: react!._id.toString(), evidence: 'EXPLICIT', source: 'SKILL_SECTION', yearsUsed: 2, lastUsedYear: 2025, strength: 0.8, mentions: 1 }];
    await request(app).patch(`/api/v1/intake/candidate-profiles/${first.body.data._id}`).set('Authorization', authorization).send({ skills }).expect(200);
    const edited = await CandidateProfile.findById(first.body.data._id).lean();
    expect(edited!.sourceHash, 'PATCH không được đổi sourceHash (khoá cache bóc tách)').toBe(original!.sourceHash);
    expect(edited!.editHash).toMatch(/^[a-f0-9]{64}$/);

    const second = await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: SAMPLE_CV_TEXT }).expect(201);
    expect(second.body.data._id).toBe(first.body.data._id);
    expect(second.body.data.skills).toHaveLength(1);
    expect(extractSpy, 'tải lại sau khi sửa phải trúng cache, không gọi AI').toHaveBeenCalledTimes(1);
    expect(await CandidateProfile.countDocuments()).toBe(1);
  });

  it('JD: PATCH yêu cầu → tải lại cùng chữ trúng cache; mỗi lần sửa ra editHash khác', async () => {
    const extractSpy = vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValue(MOCK_JD_EXTRACTION);
    const { authorization } = await createCandidate();

    const first = await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: SAMPLE_JD_TEXT }).expect(201);
    const id = first.body.data._id;
    const original = await JobRequirementProfile.findById(id).lean();
    const requirements = original!.requirements.map((req: any) => ({
      id: req.id, rawLabel: req.rawLabel, skillIds: (req.skillIds ?? []).map(String), necessity: req.necessity,
      minYears: req.minYears ?? null, weight: req.weight, category: req.category,
    }));

    await request(app).patch(`/api/v1/intake/job-profiles/${id}`).set('Authorization', authorization).send({ requirements }).expect(200);
    const once = await JobRequirementProfile.findById(id).lean();
    await request(app).patch(`/api/v1/intake/job-profiles/${id}`).set('Authorization', authorization).send({ label: 'JD đã sửa' }).expect(200);
    const twice = await JobRequirementProfile.findById(id).lean();
    expect(once!.sourceHash).toBe(original!.sourceHash);
    expect(twice!.sourceHash).toBe(original!.sourceHash);
    expect(once!.editHash).toMatch(/^[a-f0-9]{64}$/);
    expect(twice!.editHash, 'lần sửa sau phải ra khoá Fit mới').not.toBe(once!.editHash);

    const second = await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: SAMPLE_JD_TEXT }).expect(201);
    expect(second.body.data._id).toBe(id);
    expect(second.body.data.label).toBe('JD đã sửa');
    expect(extractSpy).toHaveBeenCalledTimes(1);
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
