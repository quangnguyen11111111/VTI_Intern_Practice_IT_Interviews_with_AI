// Tác dụng: Kiểm thử xoá JD/CV thì xoá luôn đánh giá Fit liên quan.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'intake_cascade_access_secret_key_at_least_32_chars';
  process.env.JWT_REFRESH_SECRET = 'intake_cascade_refresh_secret_key_at_least_32_char';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import CandidateProfile from '../../src/models/candidate-profile.model';
import JobRequirementProfile from '../../src/models/job-requirement-profile.model';
import FitAssessment from '../../src/models/fit-assessment.model';
import { generateAuthTokens } from '../../src/utils/token';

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
  await Promise.all([
    User.deleteMany({}),
    CandidateProfile.deleteMany({}),
    JobRequirementProfile.deleteMany({}),
    FitAssessment.deleteMany({}),
  ]);
});

const createCandidate = async () => {
  const user = await User.create({
    email: 'cascade-candidate@example.com',
    passwordHash: 'not-used',
    fullName: 'Cascade Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    cvConsentAt: new Date(),
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return { user, authorization: `Bearer ${accessToken}` };
};

const minimalParseQuality = {
  charCount: 500,
  hasTextLayer: true,
  interleavingScore: 0,
  languageDetected: 'EN' as const,
  confidence: 1,
};

async function seedCandidateProfile(userId: mongoose.Types.ObjectId) {
  return CandidateProfile.create({
    userId,
    label: 'CV',
    sourceHash: `cv-hash-${new mongoose.Types.ObjectId().toString()}`,
    sourceFormat: 'PASTED',
    parseQuality: minimalParseQuality,
    extractorVersion: 'test-v1',
    extractionMode: 'AI',
  });
}

async function seedJobProfile(userId: mongoose.Types.ObjectId) {
  return JobRequirementProfile.create({
    userId,
    label: 'JD',
    sourceHash: `jd-hash-${new mongoose.Types.ObjectId().toString()}`,
    sourceFormat: 'PASTED',
    parseQuality: minimalParseQuality,
    extractorVersion: 'test-v1',
    extractionMode: 'AI',
  });
}

async function seedFitAssessment(
  userId: mongoose.Types.ObjectId,
  candidateProfileId: mongoose.Types.ObjectId,
  jobProfileId: mongoose.Types.ObjectId
) {
  return FitAssessment.create({
    userId,
    candidateProfileId,
    jobProfileId,
    fitPolicyVersion: 1,
    inputsHash: `hash-${new mongoose.Types.ObjectId().toString()}`,
    score: 70,
    band: 'MODERATE',
    mustCoverage: 0.8,
    niceCoverage: 0.5,
    seniorityDelta: 0,
    hasBlocker: false,
    recommendedMode: 'CALIBRATED',
    degradedInputs: false,
    engineVersion: 'test-v1',
    acknowledgedAt: new Date(),
  });
}

describe('P1-3 deleting a CandidateProfile cascades to its FitAssessments', () => {
  it('removes the CandidateProfile and every FitAssessment that references it, via the real DELETE endpoint', async () => {
    const { user, authorization } = await createCandidate();
    const cv = await seedCandidateProfile(user._id);
    const jd = await seedJobProfile(user._id);
    const assessment = await seedFitAssessment(user._id, cv._id, jd._id);

    await request(app)
      .delete(`/api/v1/intake/candidate-profiles/${cv._id.toString()}`)
      .set('Authorization', authorization)
      .expect(200);

    expect(await CandidateProfile.findById(cv._id)).toBeNull();
    expect(
      await FitAssessment.findById(assessment._id),
      'P1-3 contract: FitAssessment tied to a deleted CandidateProfile must not survive'
    ).toBeNull();
    expect(await JobRequirementProfile.findById(jd._id), 'unrelated JD must be untouched').not.toBeNull();
  });

  it('removes the JobRequirementProfile and every FitAssessment that references it, via the real DELETE endpoint', async () => {
    const { user, authorization } = await createCandidate();
    const cv = await seedCandidateProfile(user._id);
    const jd = await seedJobProfile(user._id);
    const assessment = await seedFitAssessment(user._id, cv._id, jd._id);

    await request(app)
      .delete(`/api/v1/intake/job-profiles/${jd._id.toString()}`)
      .set('Authorization', authorization)
      .expect(200);

    expect(await JobRequirementProfile.findById(jd._id)).toBeNull();
    expect(await FitAssessment.findById(assessment._id)).toBeNull();
    expect(await CandidateProfile.findById(cv._id), 'unrelated CV must be untouched').not.toBeNull();
  });

  it('leaves other FitAssessments for the same user untouched when only one CV is deleted', async () => {
    const { user, authorization } = await createCandidate();
    const cv1 = await seedCandidateProfile(user._id);
    const cv2 = await seedCandidateProfile(user._id);
    const jd = await seedJobProfile(user._id);
    const assessment1 = await seedFitAssessment(user._id, cv1._id, jd._id);
    const assessment2 = await seedFitAssessment(user._id, cv2._id, jd._id);

    await request(app)
      .delete(`/api/v1/intake/candidate-profiles/${cv1._id.toString()}`)
      .set('Authorization', authorization)
      .expect(200);

    expect(await FitAssessment.findById(assessment1._id)).toBeNull();
    expect(
      await FitAssessment.findById(assessment2._id),
      'cascade delete must be scoped to the deleted profile, not every assessment for the user'
    ).not.toBeNull();
  });
});
