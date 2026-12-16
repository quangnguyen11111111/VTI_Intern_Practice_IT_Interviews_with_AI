// Tác dụng: Kiểm thử M3 xoá tài khoản (DELETE /api/v1/profile): phải xác nhận lại (mật khẩu hoặc cụm xác nhận),
//   xoá hết dữ liệu của đúng người đó ở mọi collection, không đụng dữ liệu của người khác, token cũ hết dùng được.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';
import bcrypt from 'bcryptjs';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test_jwt_access_secret_key_at_least_32_characters_long_12345';
  process.env.JWT_REFRESH_SECRET = 'test_jwt_refresh_secret_key_at_least_32_characters_long_67890';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import { generateAuthTokens } from '../../src/utils/token';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { InterviewSubmissionModel } from '../../src/models/interview-submission.model';
import { InterviewEvaluationResultModel } from '../../src/models/interview-evaluation-result.model';
import { OperationRecordModel } from '../../src/models/operation-record.model';
import { OutboxEventModel } from '../../src/models/outbox-event.model';
import { ProviderUsageAttemptModel } from '../../src/models/provider-usage-attempt.model';
import { UserQuotaLedgerModel } from '../../src/models/user-quota-ledger.model';
import CandidateProfile from '../../src/models/candidate-profile.model';
import JobRequirementProfile from '../../src/models/job-requirement-profile.model';
import FitAssessment from '../../src/models/fit-assessment.model';
import { InterviewQuotaModel } from '../../src/models/interview-quota.model';
import { IntakeQuotaModel } from '../../src/models/intake-quota.model';
import SttQuotaModel from '../../src/models/stt-quota.model';
import RefreshToken from '../../src/models/refresh-token.model';
import PasswordResetOtp from '../../src/models/password-reset-otp.model';
import { EvaluationCacheModel } from '../../src/models/evaluation-cache.model';
import { ACCOUNT_DELETION_CONFIRMATION } from '../../src/services/auth/account-deletion';

let replSet: MongoMemoryReplSet;

const OWNED = [
  InterviewSessionModel, InterviewQuestionModel, InterviewSubmissionModel, InterviewEvaluationResultModel,
  OperationRecordModel, OutboxEventModel, ProviderUsageAttemptModel, UserQuotaLedgerModel,
  CandidateProfile, JobRequirementProfile, FitAssessment, InterviewQuotaModel, IntakeQuotaModel, SttQuotaModel,
  RefreshToken, PasswordResetOtp, EvaluationCacheModel,
] as unknown as mongoose.Model<any>[];

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
  await Promise.all([User, ...OWNED].map((model) => (model as any).createCollection().catch(() => undefined)));
});

afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});

beforeEach(async () => {
  await Promise.all([User, ...OWNED].map((model) => (model as any).deleteMany({})));
});

// Chen ban ghi toi thieu (bo qua validate) vao moi collection, gan voi dung nguoi dung -> chi kiem logic xoa.
async function seedOwnedData(userId: mongoose.Types.ObjectId) {
  const id = userId.toString();
  const sessionId = new mongoose.Types.ObjectId();
  const operationId = new mongoose.Types.ObjectId();
  const raw = (model: mongoose.Model<any>, doc: Record<string, unknown>) => model.collection.insertOne(doc);
  await raw(InterviewSessionModel, { _id: sessionId, userId: id });
  await raw(InterviewQuestionModel, { sessionId, ownerId: id });
  await raw(InterviewSubmissionModel, { sessionId, ownerId: userId, operationId });
  await raw(InterviewEvaluationResultModel, { sessionId, operationId });
  await raw(OperationRecordModel, { _id: operationId, actorId: userId, targetId: sessionId });
  await raw(OutboxEventModel, { aggregateId: sessionId, operationId, businessKey: `bk-${id}` });
  await raw(ProviderUsageAttemptModel, { operationId });
  await raw(UserQuotaLedgerModel, { actorId: userId, operationId });
  await raw(CandidateProfile, { userId });
  await raw(JobRequirementProfile, { userId });
  await raw(FitAssessment, { userId });
  await raw(InterviewQuotaModel, { userId: id, key: `k-${id}` });
  await raw(IntakeQuotaModel, { userId: id, key: `k-${id}` });
  await raw(SttQuotaModel, { userId: id });
  await raw(RefreshToken, { userId, sessionId: `s-${id}`, tokenHash: `th-${id}`, jti: `jti-${id}` });
  await raw(PasswordResetOtp, { userId });
  await raw(EvaluationCacheModel, { userId: id, cacheKey: `ck-${id}` });
}

const countFor = async () => Promise.all(OWNED.map((model) => model.countDocuments({})));

async function createUser(email: string, password: string | null) {
  const user = await User.create({
    email,
    ...(password ? { passwordHash: await bcrypt.hash(password, 4) } : { googleSubject: `google-${email}` }),
    fullName: 'Candidate User',
    role: 'CANDIDATE',
    status: 'ACTIVE',
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return { user, authorization: `Bearer ${accessToken}` };
}

describe('M3 DELETE /api/v1/profile', () => {
  it('cần đăng nhập', async () => {
    const response = await request(app).delete('/api/v1/profile').send({});
    expect(response.status).toBe(401);
  });

  it('sai mật khẩu → 400, không xoá gì', async () => {
    const { user, authorization } = await createUser('a@example.com', 'Correct#Pass1');
    await seedOwnedData(user._id as mongoose.Types.ObjectId);
    const before = await countFor();
    const response = await request(app).delete('/api/v1/profile').set('Authorization', authorization).send({ password: 'wrong' });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe('ACCOUNT_DELETE_PASSWORD_INVALID');
    expect(await countFor()).toEqual(before);
    expect(await User.countDocuments({ _id: user._id })).toBe(1);
  });

  it('đúng mật khẩu → xoá mọi dữ liệu của người đó, giữ nguyên dữ liệu người khác, token cũ không dùng được nữa', async () => {
    const target = await createUser('a@example.com', 'Correct#Pass1');
    const other = await createUser('b@example.com', 'Other#Pass1');
    await seedOwnedData(target.user._id as mongoose.Types.ObjectId);
    await seedOwnedData(other.user._id as mongoose.Types.ObjectId);

    const response = await request(app)
      .delete('/api/v1/profile')
      .set('Authorization', target.authorization)
      .send({ password: 'Correct#Pass1' });

    expect(response.status).toBe(200);
    // Moi collection con dung 1 ban ghi (cua nguoi kia).
    expect(await countFor()).toEqual(OWNED.map(() => 1));
    expect(await User.countDocuments({ _id: target.user._id })).toBe(0);
    expect(await User.countDocuments({ _id: other.user._id })).toBe(1);
    const deleted = response.body.data.deleted as Record<string, number>;
    expect(deleted.users).toBe(1);
    expect(deleted.interviewSessions).toBe(1);
    expect(deleted.candidateProfiles).toBe(1);
    expect(deleted.refreshTokens).toBe(1);

    const after = await request(app).get('/api/v1/profile').set('Authorization', target.authorization);
    expect(after.status).toBe(401);
  });

  it('tài khoản chỉ đăng nhập Google: phải gõ đúng cụm xác nhận', async () => {
    const { user, authorization } = await createUser('g@example.com', null);
    const wrong = await request(app).delete('/api/v1/profile').set('Authorization', authorization).send({ confirmation: 'xoa' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe('ACCOUNT_DELETE_CONFIRMATION_INVALID');
    const ok = await request(app)
      .delete('/api/v1/profile')
      .set('Authorization', authorization)
      .send({ confirmation: ACCOUNT_DELETION_CONFIRMATION.toLowerCase() });
    expect(ok.status).toBe(200);
    expect(await User.countDocuments({ _id: user._id })).toBe(0);
  });

  it('trường lạ trong body bị từ chối (schema strict)', async () => {
    const { authorization } = await createUser('a@example.com', 'Correct#Pass1');
    const response = await request(app).delete('/api/v1/profile').set('Authorization', authorization).send({ password: 'x', userId: 'abc' });
    expect(response.status).toBe(400);
  });
});
