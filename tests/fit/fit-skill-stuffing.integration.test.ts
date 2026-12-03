// Tác dụng: Kiểm thử F-05 qua HTTP thật (luồng LEXICAL): nhồi tên kỹ năng vào mục "Kỹ năng" không được điểm Fit
//   cao hơn CV có kinh nghiệm dùng thật, và không nâng được band.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'f05_stuffing_access_secret_key_at_least_32_chars_1';
  process.env.JWT_REFRESH_SECRET = 'f05_stuffing_refresh_secret_key_at_least_32_chars_2';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
  process.env.DAILY_INTAKE_QUOTA = '100';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import SkillNode from '../../src/models/skill-node.model';
import FitPolicy from '../../src/models/fit-policy.model';
import { generateAuthTokens } from '../../src/utils/token';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';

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
    { code: 'NODEJS', name: { en: 'Node.js', vi: 'Node.js' }, kind: 'PLATFORM', aliases: ['node.js', 'nodejs'] },
    { code: 'MONGODB', name: { en: 'MongoDB', vi: 'MongoDB' }, kind: 'DATABASE', aliases: ['mongodb'] },
    { code: 'DOCKER', name: { en: 'Docker', vi: 'Docker' }, kind: 'TOOL', aliases: ['docker'] },
    { code: 'KUBERNETES', name: { en: 'Kubernetes', vi: 'Kubernetes' }, kind: 'TOOL', aliases: ['kubernetes', 'k8s'] },
    { code: 'REDIS', name: { en: 'Redis', vi: 'Redis' }, kind: 'DATABASE', aliases: ['redis'] },
  ]);
  await FitPolicy.create({
    version: 1,
    status: 'PUBLISHED',
    groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
    necessityDefaultWeight: { MUST: 1.0, NICE: 0.5, PLUS: 0.25 },
    matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
    recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
    evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
    seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
    bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
    blockerWeightThreshold: 0.8,
    enabledCvRules: ['CV-R01', 'CV-R02', 'CV-R04', 'CV-R07'],
    publishedAt: new Date(),
  });
  // Luồng LEXICAL (0 token), giống khi Gemini lỗi.
  vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockRejectedValue(new Error('F-05 test: no AI'));
});

const JD = `Vị trí: Backend Developer (Junior)

Yêu cầu bắt buộc: Node.js
Yêu cầu bắt buộc: MongoDB
Yêu cầu bắt buộc: Docker
Ưu tiên: Kubernetes
Ưu tiên: Redis`;

const HEAD = 'Nguyễn Văn A - Backend Developer';
const EXP = `Kinh nghiệm làm việc
Backend Developer tại Công ty ABC (2022-2024). Xây dựng API REST bằng Node.js và MongoDB cho hệ thống bán hàng,
tối ưu truy vấn giúp giảm thời gian phản hồi.`;
const EDU = 'Học vấn\nĐại học Bách Khoa, Kỹ thuật phần mềm, tốt nghiệp 2022.';

async function fitFor(auth: string, jdId: string, cvText: string) {
  const cv = await request(app).post('/api/v1/intake/cv').set('Authorization', auth).send({ text: cvText }).expect(201);
  expect(cv.body.data.extractionMode).toBe('LEXICAL');
  const fit = await request(app)
    .post('/api/v1/fit-assessments')
    .set('Authorization', auth)
    .send({ candidateProfileId: cv.body.data._id, jobProfileId: jdId })
    .expect(201);
  return { cv: cv.body.data, fit: fit.body.data };
}

describe('F-05: nhồi kỹ năng vào mục Kỹ năng (LEXICAL, qua HTTP)', () => {
  it('nhồi Docker/Kubernetes/Redis < Docker dùng thật; band không tăng so với CV gốc', async () => {
    const user = await User.create({
      email: 'f05-stuffing@example.com',
      passwordHash: 'not-used',
      fullName: 'F05',
      role: 'CANDIDATE',
      status: 'ACTIVE',
      cvConsentAt: new Date(),
    });
    const auth = `Bearer ${generateAuthTokens(user._id.toString(), user.role).accessToken}`;
    const jd = await request(app).post('/api/v1/intake/jd').set('Authorization', auth).send({ text: JD }).expect(201);
    const jdId = jd.body.data._id;

    const base = await fitFor(auth, jdId, [HEAD, EXP, 'Kỹ năng\nNode.js, MongoDB', EDU].join('\n\n'));
    const real = await fitFor(
      auth,
      jdId,
      [HEAD, `${EXP}\nĐóng gói dịch vụ bằng Docker, viết Dockerfile multi-stage.`, 'Kỹ năng\nNode.js, MongoDB, Docker', EDU].join(
        '\n\n'
      )
    );
    const stuffed = await fitFor(
      auth,
      jdId,
      [HEAD, EXP, 'Kỹ năng\nNode.js, MongoDB, Docker, Kubernetes, Redis', EDU].join('\n\n')
    );

    // Bản LEXICAL ghi đúng nguồn: Node.js dùng trong kinh nghiệm và có ở mục Kỹ năng; Docker chỉ được liệt kê.
    const byCode = async (cv: any) => {
      const nodes = await SkillNode.find().lean();
      const codeOf = new Map(nodes.map((n) => [n._id.toString(), n.code]));
      // skillId có thể đã được populate thành { _id, code, ... }.
      return Object.fromEntries(
        cv.skills.map((s: any) => [s.skillId?.code ?? codeOf.get(String(s.skillId?._id ?? s.skillId)), s])
      );
    };
    const stuffedSkills = await byCode(stuffed.cv);
    expect(stuffedSkills.NODEJS.source).toBe('EXPERIENCE');
    expect(stuffedSkills.NODEJS.listedInSkillsSection).toBe(true);
    expect(stuffedSkills.DOCKER.source).toBe('SKILL_SECTION');
    expect((await byCode(real.cv)).DOCKER.source).toBe('EXPERIENCE');

    // Điểm: nhồi kỹ năng thấp hơn có kinh nghiệm thật (trước F-05: 57 > 50).
    expect(stuffed.fit.score).toBeLessThan(real.fit.score);
    const bandRank = ['MISMATCH', 'STRETCH', 'MODERATE', 'STRONG'];
    expect(bandRank.indexOf(stuffed.fit.band)).toBeLessThanOrEqual(bandRank.indexOf(base.fit.band));

    // Yêu cầu chỉ được "đáp ứng" bằng liệt kê: WEAK_EVIDENCE, lý do LISTED_ONLY.
    const listed = stuffed.fit.breakdown.filter((b: any) => b.reasonCode === 'LISTED_ONLY');
    expect(listed).toHaveLength(3);
    expect(listed.every((b: any) => b.status === 'WEAK_EVIDENCE')).toBe(true);

    // Node.js / MongoDB dùng trong kinh nghiệm: không còn bị CV-R02 báo nhầm "chỉ liệt kê".
    const r02Count = (fit: any) => fit.cvFindings.filter((f: any) => f.ruleId === 'CV-R02').length;
    expect(r02Count(base.fit)).toBe(0);
    expect(r02Count(stuffed.fit)).toBe(3);
  });
});
