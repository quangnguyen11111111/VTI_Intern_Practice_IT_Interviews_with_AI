// Tác dụng: Kiểm thử API danh mục, tạo phiên phỏng vấn và cổng chặn Fit qua HTTP.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'aip55_access_secret_key_at_least_32_characters_123';
  process.env.JWT_REFRESH_SECRET = 'aip55_refresh_secret_key_at_least_32_characters_456';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import Role from '../../src/models/role.model';
import Level from '../../src/models/level.model';
import Technology from '../../src/models/technology.model';
import RefreshToken from '../../src/models/refresh-token.model';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { PdfParser } from '../../src/utils/parsers/PdfParser';
import FitAssessment from '../../src/models/fit-assessment.model';
import JobRequirementProfile from '../../src/models/job-requirement-profile.model';
import CandidateProfile from '../../src/models/candidate-profile.model';
import SkillNodeModel from '../../src/models/skill-node.model';
import {
  createTaxonomyFixture,
  createUserFixture,
  TaxonomyFixture,
  UserFixture,
} from '../helpers/factories';

let mongo: MongoMemoryReplSet;
let candidate: UserFixture;
let secondCandidate: UserFixture;
let admin: UserFixture;
let taxonomy: TaxonomyFixture;

const bearer = (fixture: UserFixture) => ({ Authorization: `Bearer ${fixture.accessToken}` });
const validSetup = () => ({
  jobPosition: taxonomy.role._id.toString(),
  level: taxonomy.level._id.toString(),
  techStacks: [taxonomy.technology._id.toString()],
  language: 'EN',
  secondsPerQuestion: 120,
  strategy: 'STANDARD',
});

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri('aip55_configuration'));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await Promise.all([
    User.deleteMany({}),
    RefreshToken.deleteMany({}),
    Role.deleteMany({}),
    Level.deleteMany({}),
    Technology.deleteMany({}),
    InterviewSessionModel.deleteMany({}),
    InterviewQuestionModel.deleteMany({}),
    FitAssessment.deleteMany({}),
  ]);

  [candidate, secondCandidate, admin, taxonomy] = await Promise.all([
    createUserFixture(),
    createUserFixture(),
    createUserFixture({ role: 'ADMIN' }),
    createTaxonomyFixture(),
  ]);
});

describe('AIP-55 taxonomy contracts', () => {
  it('lists and filters isolated active taxonomy records with authenticated access', async () => {
    const roles = await request(app)
      .get(`/api/v1/roles?status=ACTIVE&code=${taxonomy.role.code}`)
      .set(bearer(candidate))
      .expect(200);
    const technologies = await request(app)
      .get(`/api/v1/technologies?status=ACTIVE&roleId=${taxonomy.role._id}`)
      .set(bearer(candidate))
      .expect(200);
    const levels = await request(app)
      .get(`/api/v1/levels?status=ACTIVE&code=${taxonomy.level.code}`)
      .set(bearer(candidate))
      .expect(200);

    expect(roles.body.data.roles, 'AIP-55 contract: code/status filter must return only the requested role')
      .toHaveLength(1);
    expect(roles.body.data.roles[0].code).toBe(taxonomy.role.code);
    expect(
      technologies.body.data.technologies.map((item: { _id: string }) => item._id),
      'AIP-55 contract: roleId filter must not leak unrelated technologies'
    ).toEqual([taxonomy.technology._id.toString()]);
    expect(levels.body.data.levels).toHaveLength(1);
    expect(levels.body.data.levels[0].code).toBe(taxonomy.level.code);
  });

  it('requires authentication for taxonomy reads', async () => {
    const response = await request(app).get('/api/v1/roles').expect(401);
    expect(response.body.code, 'AIP-55 contract: taxonomy reads require a live authenticated user')
      .toBe('AUTH_UNAUTHORIZED');
  });

  it('allows Admin mutation and rejects duplicate or malformed codes', async () => {
    const created = await request(app)
      .post('/api/v1/roles')
      .set(bearer(admin))
      .send({ code: 'aip55_new_role', name: 'Platform Engineer' })
      .expect(201);
    expect(created.body.data.code).toBe('AIP55_NEW_ROLE');

    await request(app)
      .post('/api/v1/roles')
      .set(bearer(admin))
      .send({ code: 'AIP55_NEW_ROLE', name: 'Duplicate' })
      .expect(400);

    const malformed = await request(app)
      .post('/api/v1/roles')
      .set(bearer(admin))
      .send({ code: 'bad code!', name: 'Invalid Code' })
      .expect(400);
    expect(malformed.body.code).toBe('VALIDATION_ERROR');
  });

  it('supports Admin create/read/update/soft-delete contracts for every taxonomy type', async () => {
    const createdRole = await request(app)
      .post('/api/v1/roles')
      .set(bearer(admin))
      .send({ code: 'AIP55_CRUD_ROLE', name: 'CRUD Role' })
      .expect(201);
    const createdLevel = await request(app)
      .post('/api/v1/levels')
      .set(bearer(admin))
      .send({ code: 'AIP55_CRUD_LEVEL', name: 'CRUD Level' })
      .expect(201);
    const createdTechnology = await request(app)
      .post('/api/v1/technologies')
      .set(bearer(admin))
      .send({
        code: 'AIP55_CRUD_TECH',
        name: 'CRUD Technology',
        roles: [createdRole.body.data._id],
        icon: 'https://cdn.example.test/aip55.svg',
      })
      .expect(201);

    const resources = [
      { path: 'roles', id: createdRole.body.data._id },
      { path: 'levels', id: createdLevel.body.data._id },
      { path: 'technologies', id: createdTechnology.body.data._id },
    ];
    for (const resource of resources) {
      await request(app)
        .get(`/api/v1/${resource.path}/${resource.id}`)
        .set(bearer(candidate))
        .expect(200);
      await request(app)
        .put(`/api/v1/${resource.path}/${resource.id}`)
        .set(bearer(admin))
        .send({ description: `Updated ${resource.path}` })
        .expect(200);
      await request(app)
        .delete(`/api/v1/${resource.path}/${resource.id}`)
        .set(bearer(admin))
        .expect(200);
    }

    expect((await Role.findById(createdRole.body.data._id))?.status).toBe('INACTIVE');
    expect((await Level.findById(createdLevel.body.data._id))?.status).toBe('INACTIVE');
    expect((await Technology.findById(createdTechnology.body.data._id))?.status).toBe('INACTIVE');
  });

  it('blocks Candidate taxonomy mutations without changing database state', async () => {
    const before = {
      roles: await Role.countDocuments(),
      levels: await Level.countDocuments(),
      technologies: await Technology.countDocuments(),
    };

    const responses = await Promise.all([
      request(app).post('/api/v1/roles').set(bearer(candidate)).send({ code: 'NOPE', name: 'Nope' }),
      request(app).put(`/api/v1/levels/${taxonomy.level._id}`).set(bearer(candidate)).send({ name: 'Forged' }),
      request(app).delete(`/api/v1/technologies/${taxonomy.technology._id}`).set(bearer(candidate)),
    ]);

    expect(
      responses.map((response) => response.status),
      'AIP-55 contract: Candidate must be forbidden from every taxonomy mutation'
    ).toEqual([403, 403, 403]);
    expect(await Role.countDocuments()).toBe(before.roles);
    expect(await Level.countDocuments()).toBe(before.levels);
    expect(await Technology.countDocuments()).toBe(before.technologies);
    expect((await Level.findById(taxonomy.level._id))?.name).toBe(taxonomy.level.name);
    expect((await Technology.findById(taxonomy.technology._id))?.status).toBe('ACTIVE');
  });

  it('enforces pagination boundaries without leaking an unbounded result', async () => {
    const firstPage = await request(app)
      .get('/api/v1/roles?page=1&limit=1')
      .set(bearer(candidate))
      .expect(200);
    const maxPage = await request(app)
      .get('/api/v1/roles?page=1&limit=1000')
      .set(bearer(candidate))
      .expect(200);
    const below = await request(app)
      .get('/api/v1/roles?page=0&limit=1')
      .set(bearer(candidate))
      .expect(400);
    const above = await request(app)
      .get('/api/v1/roles?page=1&limit=1001')
      .set(bearer(candidate))
      .expect(400);

    expect(firstPage.body.data.roles).toHaveLength(1);
    expect(maxPage.body.data.roles.length).toBe(await Role.countDocuments());
    expect([below.body.code, above.body.code]).toEqual(['VALIDATION_ERROR', 'VALIDATION_ERROR']);
  });

  it('rejects malformed taxonomy IDs before any repository CastError', async () => {
    const response = await request(app)
      .get('/api/v1/technologies/not-an-object-id')
      .set(bearer(candidate))
      .expect(400);
    expect(response.body.code, 'AIP-55 contract: malformed IDs use the canonical validation error')
      .toBe('VALIDATION_ERROR');
  });
});

describe('AIP-55 interview setup and ownership contracts', () => {
  it('persists a valid isolated setup using the authenticated owner and safe defaults', async () => {
    const response = await request(app)
      .post('/api/v1/interviews')
      .set(bearer(candidate))
      .send({
        jobPosition: taxonomy.role._id.toString(),
        level: taxonomy.level._id.toString(),
        techStacks: [taxonomy.technology._id.toString()],
      })
      .expect(201);

    const stored = await InterviewSessionModel.findById(response.body.data.id).lean();
    expect(stored?.userId, 'AIP-55 contract: owner comes only from the access-token identity')
      .toBe(candidate.user._id.toString());
    expect(stored?.setupData).toMatchObject({
      language: 'VI',
      secondsPerQuestion: 300,
      strategy: 'STANDARD',
    });
    expect(stored?.status).toBe('PENDING');
    expect(stored?.version).toBe(0);
  });

  const LOCAL_JD_TEXT =
    'Yêu cầu: Node.js, ít nhất 2 năm kinh nghiệm. Quyền lợi: lương tháng 13, ưu tiên ứng viên biết Docker.';

  it('accepts a valid JD setup without invoking an external service', async () => {
    const parser = vi.spyOn(PdfParser.prototype, 'parse').mockResolvedValueOnce(LOCAL_JD_TEXT);
    const response = await request(app)
      .post('/api/v1/interviews/generate-from-jd')
      .set(bearer(candidate))
      .field('language', 'EN')
      .field('secondsPerQuestion', '180')
      .field('strategy', 'STANDARD')
      .attach('jdFile', Buffer.from('%PDF-1.7 local fixture'), {
        filename: 'fixture.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);

    expect(parser).toHaveBeenCalledOnce();
    expect(response.body.data.setupData.jdText).toBe(LOCAL_JD_TEXT);
    expect(response.body.data.userId).toBe(candidate.user._id.toString());
  });

  it('applies upload type and size boundaries after authentication', async () => {
    const unsupported = await request(app)
      .post('/api/v1/interviews/generate-from-jd')
      .set(bearer(candidate))
      .attach('jdFile', Buffer.from('plain text'), {
        filename: 'fixture.txt',
        contentType: 'text/plain',
      })
      .expect(415);
    const oversized = await request(app)
      .post('/api/v1/interviews/generate-from-jd')
      .set(bearer(candidate))
      .attach('jdFile', Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: 'fixture.pdf',
        contentType: 'application/pdf',
      })
      .expect(413);

    expect(unsupported.body.code).toBe('UNSUPPORTED_FILE_TYPE');
    expect(oversized.body.code).toBe('UPLOAD_TOO_LARGE');
  });

  it('rejects extra fields in JD setup before parsing the JD', async () => {
    const parser = vi.spyOn(PdfParser.prototype, 'parse');
    const response = await request(app)
      .post('/api/v1/interviews/generate-from-jd')
      .set(bearer(candidate))
      .field('techStacks', 'not-json')
      .attach('jdFile', Buffer.from('%PDF-1.7 local fixture'), {
        filename: 'fixture.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);

    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(parser, 'AIP-55 contract: invalid setup must fail before JD parsing').not.toHaveBeenCalled();
  });

  it('rejects forged owner and role fields without creating a session', async () => {
    for (const injectedField of [
      { userId: secondCandidate.user._id.toString() },
      { ownerId: secondCandidate.user._id.toString() },
      { role: 'ADMIN' },
    ]) {
      const response = await request(app)
        .post('/api/v1/interviews')
        .set(bearer(candidate))
        .send({ ...validSetup(), ...injectedField })
        .expect(400);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    }

    expect(
      await InterviewSessionModel.countDocuments(),
      'AIP-55 contract: rejected ownership injection must have no persistence side effect'
    ).toBe(0);
  });

  it('allows owner reads and blocks cross-user IDOR and Admin bypass', async () => {
    const created = await request(app)
      .post('/api/v1/interviews')
      .set(bearer(candidate))
      .send(validSetup())
      .expect(201);
    const id = created.body.data.id;

    await request(app).get(`/api/v1/interviews/${id}`).set(bearer(candidate)).expect(200);
    const crossUser = await request(app)
      .get(`/api/v1/interviews/${id}`)
      .set(bearer(secondCandidate))
      .expect(403);
    const adminBypass = await request(app)
      .get(`/api/v1/interviews/${id}`)
      .set(bearer(admin))
      .expect(403);

    expect(crossUser.body.code).toBe('AUTH_FORBIDDEN');
    expect(adminBypass.body.code).toBe('AUTH_FORBIDDEN');
  });

  it('rejects missing, unknown, inactive, unrelated, duplicate, and excessive taxonomy input', async () => {
    const unknownId = new mongoose.Types.ObjectId().toString();
    const invalidPayloads: Array<{ payload: Record<string, unknown>; code: string }> = [
      { payload: { ...validSetup(), jobPosition: undefined }, code: 'VALIDATION_ERROR' },
      { payload: { ...validSetup(), jobPosition: unknownId }, code: 'SETUP_ROLE_INVALID' },
      { payload: { ...validSetup(), jobPosition: taxonomy.inactiveRole._id.toString() }, code: 'SETUP_ROLE_INVALID' },
      { payload: { ...validSetup(), level: taxonomy.inactiveLevel._id.toString() }, code: 'SETUP_LEVEL_INVALID' },
      { payload: { ...validSetup(), techStacks: [unknownId] }, code: 'SETUP_TECHNOLOGY_INVALID' },
      { payload: { ...validSetup(), techStacks: [taxonomy.inactiveTechnology._id.toString()] }, code: 'SETUP_TECHNOLOGY_INVALID' },
      { payload: { ...validSetup(), techStacks: [taxonomy.otherRoleTechnology._id.toString()] }, code: 'SETUP_TECHNOLOGY_INVALID' },
      { payload: { ...validSetup(), techStacks: [taxonomy.technology._id.toString(), taxonomy.technology._id.toString()] }, code: 'VALIDATION_ERROR' },
      { payload: { ...validSetup(), techStacks: Array.from({ length: 11 }, () => new mongoose.Types.ObjectId().toString()) }, code: 'VALIDATION_ERROR' },
    ];

    for (const { payload, code } of invalidPayloads) {
      const response = await request(app)
        .post('/api/v1/interviews')
        .set(bearer(candidate))
        .send(payload)
        .expect(400);
      expect(response.body.code, `AIP-55 contract: invalid setup must fail with ${code}`).toBe(code);
    }

    expect(await InterviewSessionModel.countDocuments()).toBe(0);
  });

  it('enforces timer, language, and strategy boundaries', async () => {
    for (const payload of [
      { ...validSetup(), secondsPerQuestion: 59 },
      { ...validSetup(), secondsPerQuestion: 601 },
      { ...validSetup(), secondsPerQuestion: 60.5 },
      { ...validSetup(), language: 'FR' },
      { ...validSetup(), strategy: 'RANDOM' },
    ]) {
      const response = await request(app)
        .post('/api/v1/interviews')
        .set(bearer(candidate))
        .send(payload)
        .expect(400);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    }

    // P4-7: ADAPTIVE (phong van hoi thoai theo luot) da duoc bat.
    const adaptive = await request(app)
      .post('/api/v1/interviews')
      .set(bearer(candidate))
      .send({ ...validSetup(), strategy: 'ADAPTIVE' })
      .expect(201);
    expect(adaptive.body.data.setupData.strategy).toBe('ADAPTIVE');

    for (const secondsPerQuestion of [60, 600]) {
      await request(app)
        .post('/api/v1/interviews')
        .set(bearer(candidate))
        .send({ ...validSetup(), secondsPerQuestion })
        .expect(201);
    }
  });

  it('rejects malformed session IDs with a canonical 400 instead of a database error', async () => {
    const response = await request(app)
      .get('/api/v1/interviews/not-an-object-id')
      .set(bearer(candidate))
      .expect(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });
});

describe('P1-20 fit gate enforced through the real HTTP API (not just the unit-stubbed service)', () => {
  const createFitAssessment = (overrides: Partial<Record<string, unknown>> = {}) =>
    FitAssessment.create({
      userId: candidate.user._id,
      candidateProfileId: new mongoose.Types.ObjectId(),
      jobProfileId: new mongoose.Types.ObjectId(),
      fitPolicyVersion: 1,
      inputsHash: `test-hash-${new mongoose.Types.ObjectId().toString()}`,
      score: 72,
      band: 'MODERATE',
      mustCoverage: 0.8,
      niceCoverage: 0.5,
      seniorityDelta: 0,
      hasBlocker: false,
      recommendedMode: 'CALIBRATED',
      engineVersion: 'test-v1',
      acknowledgedAt: null,
      ...overrides,
    });

  it('rejects session creation with FIT_NOT_ACKNOWLEDGED when the linked assessment has not been acknowledged', async () => {
    const assessment = await createFitAssessment();

    const response = await request(app)
      .post('/api/v1/interviews')
      .set(bearer(candidate))
      .send({ ...validSetup(), fitAssessmentId: assessment._id.toString() })
      .expect(409);

    expect(response.body.code).toBe('FIT_NOT_ACKNOWLEDGED');
    expect(
      await InterviewSessionModel.countDocuments(),
      'blocked fit gate must have no persistence side effect'
    ).toBe(0);
  });

  it('rejects with FIT_ASSESSMENT_NOT_FOUND when the assessment belongs to another user', async () => {
    const assessment = await createFitAssessment({
      userId: secondCandidate.user._id,
      acknowledgedAt: new Date(),
    });

    const response = await request(app)
      .post('/api/v1/interviews')
      .set(bearer(candidate))
      .send({ ...validSetup(), fitAssessmentId: assessment._id.toString() })
      .expect(404);

    expect(response.body.code).toBe('FIT_ASSESSMENT_NOT_FOUND');
    expect(await InterviewSessionModel.countDocuments()).toBe(0);
  });

  it('creates the session once the linked assessment has been acknowledged', async () => {
    const assessment = await createFitAssessment({ acknowledgedAt: new Date() });

    const response = await request(app)
      .post('/api/v1/interviews')
      .set(bearer(candidate))
      .send({ ...validSetup(), fitAssessmentId: assessment._id.toString() })
      .expect(201);

    const stored = await InterviewSessionModel.findById(response.body.data.id).lean();
    expect(stored?.setupData?.fitAssessmentId).toBe(assessment._id.toString());
    // Khong gui mode -> mac dinh theo recommendedMode cua bao cao phu hop.
    expect(stored?.setupData?.mode).toBe('CALIBRATED');
  });

  it('stores the practice mode chosen by the user and rejects a mode without a fit assessment', async () => {
    const assessment = await createFitAssessment({ acknowledgedAt: new Date() });

    const created = await request(app)
      .post('/api/v1/interviews')
      .set(bearer(candidate))
      .send({ ...validSetup(), fitAssessmentId: assessment._id.toString(), mode: 'GAP_FOCUSED' })
      .expect(201);
    const stored = await InterviewSessionModel.findById(created.body.data.id).lean();
    expect(stored?.setupData?.mode).toBe('GAP_FOCUSED');

    const rejected = await request(app)
      .post('/api/v1/interviews')
      .set(bearer(candidate))
      .send({ ...validSetup(), mode: 'TARGET' })
      .expect(400);
    expect(rejected.body.code).toBe('VALIDATION_ERROR');
  });

  it('suggests role/level/technologies from the JD of an owned fit assessment', async () => {
    const jd = await JobRequirementProfile.create({
      userId: candidate.user._id,
      label: 'JD test',
      sourceHash: `jd-${new mongoose.Types.ObjectId().toString()}`,
      sourceFormat: 'PASTED',
      parseQuality: { charCount: 100, hasTextLayer: true, interleavingScore: 0, languageDetected: 'EN', confidence: 1 },
      roleId: taxonomy.role._id,
      levelId: taxonomy.level._id,
      requirements: [],
      interviewInsights: {
        jobTitle: 'Backend Engineer',
        seniority: 'JUNIOR',
        techStack: { languages: [taxonomy.technology.name], frameworks: [], databases: [], cloudDevops: [], tools: [], others: [] },
        mustHaveSkills: [],
      },
      extractorVersion: 'test',
      extractionMode: 'AI',
    });
    const assessment = await createFitAssessment({ jobProfileId: jd._id, acknowledgedAt: new Date() });

    const response = await request(app)
      .get(`/api/v1/interviews/setup-suggestion?fitAssessmentId=${assessment._id.toString()}`)
      .set(bearer(candidate))
      .expect(200);
    expect(response.body.data).toMatchObject({
      roleId: taxonomy.role._id.toString(),
      levelId: taxonomy.level._id.toString(),
      technologyIds: [taxonomy.technology._id.toString()],
      recommendedMode: 'CALIBRATED',
      jobTitle: 'Backend Engineer',
    });

    // Bao cao cua nguoi khac -> 404, khong lo du lieu.
    const foreign = await createFitAssessment({ userId: secondCandidate.user._id, jobProfileId: jd._id });
    const denied = await request(app)
      .get(`/api/v1/interviews/setup-suggestion?fitAssessmentId=${foreign._id.toString()}`)
      .set(bearer(candidate))
      .expect(404);
    expect(denied.body.code).toBe('FIT_ASSESSMENT_NOT_FOUND');
    await JobRequirementProfile.deleteMany({});
  });

  // F-20.3: JD bóc tách LEXICAL (AI lỗi) không có interviewInsights; SkillNode chưa có technologyId.
  it('JD LEXICAL không có tóm tắt AI: vẫn gợi ý công nghệ từ kỹ năng JD theo code (cả qua kỹ năng cha)', async () => {
    const secondTech = await Technology.create({
      code: `${taxonomy.technology.code}_B`,
      name: `${taxonomy.technology.name} B`,
      status: 'ACTIVE',
      roles: [taxonomy.role._id],
    });
    const direct = await SkillNodeModel.create({
      code: taxonomy.technology.code,
      name: { en: 'Direct skill', vi: 'Direct skill' },
      kind: 'FRAMEWORK',
    });
    const parent = await SkillNodeModel.create({
      code: secondTech.code,
      name: { en: 'Parent skill', vi: 'Parent skill' },
      kind: 'FRAMEWORK',
    });
    const child = await SkillNodeModel.create({
      code: `${secondTech.code}_HOOKS`,
      name: { en: 'Child skill', vi: 'Child skill' },
      kind: 'CONCEPT',
      parentId: parent._id,
    });
    const orphan = await SkillNodeModel.create({
      code: `${taxonomy.technology.code}_NO_TECH`,
      name: { en: 'No tech', vi: 'No tech' },
      kind: 'CONCEPT',
    });
    const requirement = (id: string, skillIds: mongoose.Types.ObjectId[], necessity: 'MUST' | 'NICE') => ({
      id, rawLabel: id, skillIds, necessity, weight: 0.5, category: 'TECH' as const,
    });
    const jd = await JobRequirementProfile.create({
      userId: candidate.user._id,
      label: 'JD lexical',
      sourceHash: `jd-${new mongoose.Types.ObjectId().toString()}`,
      sourceFormat: 'PASTED',
      parseQuality: { charCount: 100, hasTextLayer: true, interleavingScore: 0, languageDetected: 'EN', confidence: 1 },
      roleId: taxonomy.role._id,
      levelId: taxonomy.level._id,
      requirements: [
        requirement('REQ-1', [orphan._id], 'MUST'),
        requirement('REQ-2', [child._id], 'NICE'),
        requirement('REQ-3', [direct._id], 'MUST'),
      ],
      interviewInsights: null,
      extractorVersion: 'test',
      extractionMode: 'LEXICAL',
    });
    const assessment = await createFitAssessment({ jobProfileId: jd._id, acknowledgedAt: new Date() });

    const response = await request(app)
      .get(`/api/v1/interviews/setup-suggestion?fitAssessmentId=${assessment._id.toString()}`)
      .set(bearer(candidate))
      .expect(200);
    // MUST trước NICE; kỹ năng không có công nghệ tương ứng bị bỏ qua.
    expect(response.body.data.technologyIds).toEqual([taxonomy.technology._id.toString(), secondTech._id.toString()]);
    // Khong doc duoc CV (candidateProfileId khong ton tai) -> khong danh dau "CV chua co".
    expect(response.body.data.missingInCvTechnologyIds).toEqual([]);
    await Promise.all([JobRequirementProfile.deleteMany({}), SkillNodeModel.deleteMany({})]);
  });

  // TECH-2: CV chi co Next.js (con cua React), JD can NestJS (MUST) + React (NICE) -> React (CV co qua ky nang con)
  // len truoc, NestJS xuong sau va duoc danh dau CV chua co.
  it('xếp công nghệ CV đã có lên trước, đánh dấu công nghệ JD cần mà CV chưa có', async () => {
    const reactTech = await Technology.create({
      code: `${taxonomy.technology.code}_REACT`,
      name: 'React T2',
      status: 'ACTIVE',
      roles: [taxonomy.role._id],
    });
    const nestTech = await Technology.create({
      code: `${taxonomy.technology.code}_NEST`,
      name: 'NestJS T2',
      status: 'ACTIVE',
      roles: [taxonomy.role._id],
    });
    const reactSkill = await SkillNodeModel.create({ code: reactTech.code, name: { en: 'React', vi: 'React' }, kind: 'FRAMEWORK' });
    const nestSkill = await SkillNodeModel.create({ code: nestTech.code, name: { en: 'NestJS', vi: 'NestJS' }, kind: 'FRAMEWORK' });
    const nextSkill = await SkillNodeModel.create({
      code: `${reactTech.code}_NEXT`,
      name: { en: 'Next.js', vi: 'Next.js' },
      kind: 'FRAMEWORK',
      parentId: reactSkill._id,
    });
    const parseQuality = { charCount: 100, hasTextLayer: true, interleavingScore: 0, languageDetected: 'EN', confidence: 1 };
    const jd = await JobRequirementProfile.create({
      userId: candidate.user._id,
      label: 'JD nest',
      sourceHash: `jd-${new mongoose.Types.ObjectId().toString()}`,
      sourceFormat: 'PASTED',
      parseQuality,
      roleId: taxonomy.role._id,
      levelId: taxonomy.level._id,
      requirements: [
        { id: 'REQ-1', rawLabel: 'NestJS', skillIds: [nestSkill._id], necessity: 'MUST', weight: 0.5, category: 'TECH' },
        { id: 'REQ-2', rawLabel: 'React', skillIds: [reactSkill._id], necessity: 'NICE', weight: 0.5, category: 'TECH' },
      ],
      interviewInsights: null,
      extractorVersion: 'test',
      extractionMode: 'LEXICAL',
    });
    const cv = await CandidateProfile.create({
      userId: candidate.user._id,
      label: 'CV next',
      sourceHash: `cv-${new mongoose.Types.ObjectId().toString()}`,
      sourceFormat: 'PASTED',
      parseQuality,
      skills: [{ skillId: nextSkill._id, evidence: 'EXPLICIT', source: 'SKILL_SECTION', strength: 0.6, mentions: 1 }],
      extractorVersion: 'test',
      extractionMode: 'LEXICAL',
    });
    const assessment = await createFitAssessment({ jobProfileId: jd._id, candidateProfileId: cv._id, acknowledgedAt: new Date() });

    const response = await request(app)
      .get(`/api/v1/interviews/setup-suggestion?fitAssessmentId=${assessment._id.toString()}`)
      .set(bearer(candidate))
      .expect(200);
    expect(response.body.data.technologyIds).toEqual([reactTech._id.toString(), nestTech._id.toString()]);
    expect(response.body.data.missingInCvTechnologyIds).toEqual([nestTech._id.toString()]);
    await Promise.all([
      JobRequirementProfile.deleteMany({}),
      CandidateProfile.deleteMany({}),
      SkillNodeModel.deleteMany({}),
      Technology.deleteMany({ _id: { $in: [reactTech._id, nestTech._id] } }),
    ]);
  });
});
