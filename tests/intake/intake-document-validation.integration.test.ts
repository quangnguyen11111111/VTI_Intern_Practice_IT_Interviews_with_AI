// Tác dụng: Kiểm thử qua HTTP thật việc chặn tải bừa file ở /intake/cv, /intake/jd và
//   /interviews/generate-from-jd: đổi đuôi file (magic bytes), tải nhầm ô CV↔JD, file không phải CV/JD,
//   AI khai sai loại tài liệu, và trích xuất ra rỗng.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'intake_doc_validation_access_secret_at_least_32_1';
  process.env.JWT_REFRESH_SECRET = 'intake_doc_validation_refresh_secret_at_least_32_2';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import CandidateProfile from '../../src/models/candidate-profile.model';
import JobRequirementProfile from '../../src/models/job-requirement-profile.model';
import { generateAuthTokens } from '../../src/utils/token';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';
import { PdfParser } from '../../src/utils/parsers/PdfParser';
import { hasDocumentSignature } from '../../src/middlewares/upload.middleware';
import { CV_VI, INVOICE, JD_VI, TECH_ARTICLE } from '../helpers/intake-documents';

const PDF = 'application/pdf';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const audit = { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 };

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
  await Promise.all([User.deleteMany({}), CandidateProfile.deleteMany({}), JobRequirementProfile.deleteMany({})]);
});

const createCandidate = async () => {
  const user = await User.create({
    email: 'doc-validation@example.com',
    passwordHash: 'not-used',
    fullName: 'Doc Validation',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    cvConsentAt: new Date(),
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return `Bearer ${accessToken}`;
};

const mockAi = (data: Record<string, unknown>) =>
  vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValue({ data, audit } as never);

describe('hasDocumentSignature (magic bytes)', () => {
  it('nhận PDF/DOCX thật, từ chối file đổi đuôi', () => {
    expect(hasDocumentSignature(Buffer.from('%PDF-1.7\n...'), PDF)).toBe(true);
    // Đặc tả PDF cho phép vài byte rác trước header.
    expect(hasDocumentSignature(Buffer.concat([Buffer.from('\xEF\xBB\xBF\n'), Buffer.from('%PDF-1.4')]), PDF)).toBe(true);
    expect(hasDocumentSignature(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]), DOCX)).toBe(true);

    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
    expect(hasDocumentSignature(jpeg, PDF)).toBe(false);
    expect(hasDocumentSignature(jpeg, DOCX)).toBe(false);
    expect(hasDocumentSignature(Buffer.from('MZ\x90\x00 windows exe'), PDF)).toBe(false);
    // DOCX đổi đuôi thành .pdf (và ngược lại) cũng bị chặn.
    expect(hasDocumentSignature(Buffer.from([0x50, 0x4b, 0x03, 0x04]), PDF)).toBe(false);
    expect(hasDocumentSignature(Buffer.from('%PDF-1.7'), DOCX)).toBe(false);
  });
});

describe('Upload file đổi đuôi bị chặn 415 trước khi parse', () => {
  it.each([
    ['/api/v1/intake/cv', 'cvFile'],
    ['/api/v1/intake/jd', 'jdFile'],
    ['/api/v1/interviews/generate-from-jd', 'jdFile'],
  ])('%s', async (path, field) => {
    const parser = vi.spyOn(PdfParser.prototype, 'parse');
    const authorization = await createCandidate();
    const fakePdf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

    const response = await request(app)
      .post(path)
      .set('Authorization', authorization)
      .attach(field, fakePdf, { filename: 'anh-chup.pdf', contentType: PDF })
      .expect(415);

    expect(response.body.code).toBe('FILE_SIGNATURE_MISMATCH');
    expect(parser).not.toHaveBeenCalled();
  });
});

describe('/intake/cv chỉ nhận CV', () => {
  it('nhận CV thật (201)', async () => {
    mockAi({ documentType: 'CV', educations: [{ degree: 'Kỹ sư', field: 'Phần mềm', graduationYear: 2021 }] });
    const authorization = await createCandidate();
    await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: CV_VI }).expect(201);
    expect(await CandidateProfile.countDocuments()).toBe(1);
  });

  it('tải nhầm JD vào ô CV → 422 CV_LOOKS_LIKE_JD, không gọi AI', async () => {
    const ai = mockAi({});
    const authorization = await createCandidate();
    const response = await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: JD_VI }).expect(422);
    expect(response.body.code).toBe('CV_LOOKS_LIKE_JD');
    expect(response.body.message).toMatch(/mô tả công việc \(JD\)/);
    expect(ai).not.toHaveBeenCalled();
    expect(await CandidateProfile.countDocuments()).toBe(0);
  });

  it('PDF hợp lệ nhưng nội dung là hoá đơn → 422 CV_NOT_A_CV', async () => {
    vi.spyOn(PdfParser.prototype, 'parse').mockResolvedValueOnce(INVOICE);
    const ai = mockAi({});
    const authorization = await createCandidate();
    const response = await request(app)
      .post('/api/v1/intake/cv')
      .set('Authorization', authorization)
      .attach('cvFile', Buffer.from('%PDF-1.7 invoice fixture'), { filename: 'hoa-don.pdf', contentType: PDF })
      .expect(422);
    expect(response.body.code).toBe('CV_NOT_A_CV');
    expect(ai).not.toHaveBeenCalled();
  });

  it('AI khai documentType=JD dù văn bản qua được guard → 422 CV_LOOKS_LIKE_JD, không lưu', async () => {
    mockAi({ documentType: 'JD', skills: [] });
    const authorization = await createCandidate();
    const response = await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: CV_VI }).expect(422);
    expect(response.body.code).toBe('CV_LOOKS_LIKE_JD');
    expect(await CandidateProfile.countDocuments()).toBe(0);
  });

  it('AI khai documentType=OTHER → 422 CV_NOT_A_CV', async () => {
    mockAi({ documentType: 'OTHER' });
    const authorization = await createCandidate();
    const response = await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: CV_VI }).expect(422);
    expect(response.body.code).toBe('CV_NOT_A_CV');
  });

  it('trích xuất không ra kỹ năng/kinh nghiệm/dự án/học vấn nào → 422 CV_NO_CONTENT', async () => {
    mockAi({ documentType: 'CV' });
    const authorization = await createCandidate();
    const response = await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: CV_VI }).expect(422);
    expect(response.body.code).toBe('CV_NO_CONTENT');
    expect(await CandidateProfile.countDocuments()).toBe(0);
  });
});

describe('/intake/jd chỉ nhận JD', () => {
  const requirement = { rawLabel: 'Ít nhất 2 năm Node.js', skillCodes: [], necessity: 'MUST', minYears: 2, category: 'TECH' };

  it('nhận JD thật (201)', async () => {
    mockAi({ documentType: 'JD', requirements: [requirement] });
    const authorization = await createCandidate();
    await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: JD_VI }).expect(201);
    expect(await JobRequirementProfile.countDocuments()).toBe(1);
  });

  it('tải nhầm CV vào ô JD → 422 JD_LOOKS_LIKE_CV, không gọi AI', async () => {
    const ai = mockAi({});
    const authorization = await createCandidate();
    const response = await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: CV_VI }).expect(422);
    expect(response.body.code).toBe('JD_LOOKS_LIKE_CV');
    expect(ai).not.toHaveBeenCalled();
    expect(await JobRequirementProfile.countDocuments()).toBe(0);
  });

  it('bài viết bất kỳ → 422 JD_NOT_A_JD', async () => {
    const authorization = await createCandidate();
    const response = await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: TECH_ARTICLE }).expect(422);
    expect(response.body.code).toBe('JD_NOT_A_JD');
  });

  it('AI khai documentType=CV → 422 JD_LOOKS_LIKE_CV', async () => {
    mockAi({ documentType: 'CV', requirements: [requirement] });
    const authorization = await createCandidate();
    const response = await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: JD_VI }).expect(422);
    expect(response.body.code).toBe('JD_LOOKS_LIKE_CV');
  });

  it('không trích được yêu cầu nào → 422 JD_NO_REQUIREMENTS, không lưu', async () => {
    mockAi({ documentType: 'JD', requirements: [] });
    const authorization = await createCandidate();
    const response = await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: JD_VI }).expect(422);
    expect(response.body.code).toBe('JD_NO_REQUIREMENTS');
    expect(await JobRequirementProfile.countDocuments()).toBe(0);
  });
});

describe('/interviews/generate-from-jd dùng chung bộ chặn JD', () => {
  it('file PDF chứa CV → 422 JD_LOOKS_LIKE_CV', async () => {
    vi.spyOn(PdfParser.prototype, 'parse').mockResolvedValueOnce(CV_VI);
    const authorization = await createCandidate();
    const response = await request(app)
      .post('/api/v1/interviews/generate-from-jd')
      .set('Authorization', authorization)
      .field('language', 'VI')
      .field('secondsPerQuestion', '180')
      .field('strategy', 'STANDARD')
      .attach('jdFile', Buffer.from('%PDF-1.7 cv fixture'), { filename: 'cv.pdf', contentType: PDF })
      .expect(422);
    expect(response.body.code).toBe('JD_LOOKS_LIKE_CV');
  });
});

describe('hạn mức tải JD/CV mỗi ngày (DAILY_INTAKE_QUOTA) gắn ở route thật', () => {
  it('hết lượt → 429 INTAKE_QUOTA_EXCEEDED; lượt bị từ chối (422) không bị trừ', async () => {
    const previous = process.env.DAILY_INTAKE_QUOTA;
    process.env.DAILY_INTAKE_QUOTA = '1';
    try {
      const authorization = await createCandidate();
      // Tải nhầm JD vào ô CV → 422, lượt được trả lại nên vẫn còn 1 lượt.
      mockAi({});
      await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: JD_VI }).expect(422);
      await new Promise((resolve) => setTimeout(resolve, 50));

      mockAi({ documentType: 'CV', educations: [{ degree: 'Kỹ sư', field: 'Phần mềm', graduationYear: 2021 }] });
      const ok = await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: CV_VI }).expect(201);
      expect(ok.headers['x-intake-quota-remaining']).toBe('0');

      const blocked = await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: JD_VI }).expect(429);
      expect(blocked.body.code).toBe('INTAKE_QUOTA_EXCEEDED');
    } finally {
      if (previous === undefined) delete process.env.DAILY_INTAKE_QUOTA;
      else process.env.DAILY_INTAKE_QUOTA = previous;
    }
  });
});
