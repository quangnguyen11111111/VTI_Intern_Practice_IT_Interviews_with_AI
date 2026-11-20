// Tác dụng: Kiểm thử hồ sơ kỹ năng của người dùng qua các phiên.
import 'reflect-metadata';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { UserSkillProfileService } from '../../src/services/selection/UserSkillProfileService';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

afterEach(async () => {
  await Promise.all([InterviewSessionModel.deleteMany({}), InterviewQuestionModel.deleteMany({})]);
});

async function seedAnsweredQuestion(userId: mongoose.Types.ObjectId, skillId: mongoose.Types.ObjectId, score: number) {
  const session = await InterviewSessionModel.create({ userId: userId.toString(), status: 'COMPLETED' });
  await InterviewQuestionModel.create({
    sessionId: session._id,
    order: 1,
    difficulty: 3,
    content: { en: 'q', vi: 'q' },
    score,
    skillIds: [skillId],
  });
  return session;
}

describe('UserSkillProfileService.getWeaknessMap', () => {
  const service = new UserSkillProfileService();

  it('returns an empty map (neutral weakness) when the user has no history for the skill', async () => {
    const userId = new mongoose.Types.ObjectId();
    const skillId = new mongoose.Types.ObjectId();
    const map = await service.getWeaknessMap(userId.toString(), [skillId.toString()]);
    expect(map.size).toBe(0);
    expect(await service.getWeaknessMatch(userId.toString(), skillId.toString())).toBe(0.5);
  });

  it('gives a LOW score skill a HIGH weaknessMatch', async () => {
    const userId = new mongoose.Types.ObjectId();
    const skillId = new mongoose.Types.ObjectId();
    await seedAnsweredQuestion(userId, skillId, 2);

    const weaknessMatch = await service.getWeaknessMatch(userId.toString(), skillId.toString());
    expect(weaknessMatch).toBeCloseTo(0.8, 5);
  });

  it('gives a HIGH score skill a LOW weaknessMatch', async () => {
    const userId = new mongoose.Types.ObjectId();
    const skillId = new mongoose.Types.ObjectId();
    await seedAnsweredQuestion(userId, skillId, 9);

    const weaknessMatch = await service.getWeaknessMatch(userId.toString(), skillId.toString());
    expect(weaknessMatch).toBeCloseTo(0.1, 5);
  });

  it('averages scores across multiple past sessions for the same skill', async () => {
    const userId = new mongoose.Types.ObjectId();
    const skillId = new mongoose.Types.ObjectId();
    await seedAnsweredQuestion(userId, skillId, 2);
    await seedAnsweredQuestion(userId, skillId, 8);

    const weaknessMatch = await service.getWeaknessMatch(userId.toString(), skillId.toString());
    expect(weaknessMatch).toBeCloseTo(1 - (2 + 8) / 2 / 10, 5);
  });

  it('never mixes a different user history into the weaknessMatch', async () => {
    const userId = new mongoose.Types.ObjectId();
    const otherUserId = new mongoose.Types.ObjectId();
    const skillId = new mongoose.Types.ObjectId();
    await seedAnsweredQuestion(otherUserId, skillId, 0);

    const weaknessMatch = await service.getWeaknessMatch(userId.toString(), skillId.toString());
    expect(weaknessMatch).toBe(0.5);
  });

  it('weaknessMatchFor averages weakness across several skillIds of one question', () => {
    const map = new Map([
      ['a', 0.2],
      ['b', 0.8],
    ]);
    expect(service.weaknessMatchFor(['a', 'b'], map)).toBeCloseTo(0.5, 5);
    expect(service.weaknessMatchFor(['unknown'], map)).toBe(0.5);
    expect(service.weaknessMatchFor([], map)).toBe(0.5);
  });
});
