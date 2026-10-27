import 'reflect-metadata';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { QuestionSelectionService } from '../src/services/selection/QuestionSelectionService';
import { UserSkillProfileService } from '../src/services/selection/UserSkillProfileService';
import { CvGroundedQuestionBuilder } from '../src/services/selection/CvGroundedQuestionBuilder';
import { AiAvailabilityService } from '../src/services/ai/AiAvailabilityService';
import { MockAiProvider } from '../src/services/ai/providers/MockAiProvider';
import { QuestionBankItemRepository } from '../src/repositories/question-bank-item.repository';
import { InterviewBlueprintRepository } from '../src/repositories/interview-blueprint.repository';
import { CandidateProfileRepository } from '../src/repositories/candidate-profile.repository';
import { JobRequirementProfileRepository } from '../src/repositories/job-requirement-profile.repository';
import { FitAssessmentRepository } from '../src/repositories/fit-assessment.repository';
import { SkillNodeRepository } from '../src/repositories/skill-node.repository';
import QuestionBankItem from '../src/models/QuestionBankItem';
import InterviewBlueprint from '../src/models/InterviewBlueprint';
import Role from '../src/models/role.model';
import Level from '../src/models/level.model';
import { InterviewSetupPayload } from '../src/domain/interview/types';
import { AiSettingsModel } from '../src/models/AiSettings';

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
  await Promise.all([
    QuestionBankItem.deleteMany({}),
    InterviewBlueprint.deleteMany({}),
    Role.deleteMany({}),
    Level.deleteMany({}),
    AiSettingsModel.deleteMany({}),
  ]);
});

function buildService(aiProvider = new MockAiProvider()) {
  return new QuestionSelectionService(
    new QuestionBankItemRepository(),
    new InterviewBlueprintRepository(),
    new CandidateProfileRepository(),
    new JobRequirementProfileRepository(),
    new FitAssessmentRepository(),
    new SkillNodeRepository(),
    new UserSkillProfileService(),
    new CvGroundedQuestionBuilder(),
    new AiAvailabilityService(),
    aiProvider
  );
}

async function seedRoleAndLevel() {
  const role = await Role.create({ code: 'BE_DEV', name: 'Backend Developer' });
  const level = await Level.create({ code: 'JUNIOR', name: 'Junior' });
  return { roleId: role._id.toString(), levelId: level._id.toString() };
}

describe('QuestionSelectionService.selectForSession', () => {
  const userId = new mongoose.Types.ObjectId().toString();

  it('selects published bank questions matching a published blueprint without calling AI (0 token)', async () => {
    const { roleId, levelId } = await seedRoleAndLevel();
    await InterviewBlueprint.create({
      name: 'BE Junior',
      roleId,
      levelId,
      status: 'PUBLISHED',
      questionCount: 3,
      difficultyMatrix: { 1: 0, 2: 1, 3: 1, 4: 1, 5: 0 },
      typeQuota: {},
      minTechCoverage: 0,
      recencyCooldownSessions: 3,
      probeBudget: 3,
    });
    for (const difficulty of [2, 3, 4]) {
      await QuestionBankItem.create({
        code: `BE-Q-${difficulty}`,
        content: { en: `Question d${difficulty}`, vi: `Câu hỏi d${difficulty}` },
        roleIds: [roleId],
        levelIds: [levelId],
        technologyIds: [],
        skillIds: [],
        difficulty,
        type: 'THEORY',
        estimatedSeconds: 120,
        modelAnswer: { en: 'answer', vi: 'trả lời' },
        source: 'CURATED',
        status: 'PUBLISHED',
      });
    }

    const service = buildService();
    const setupData: InterviewSetupPayload = { jobPosition: roleId, level: levelId, techStacks: [] };
    const result = await service.selectForSession(setupData, userId);

    expect(result.questions).toHaveLength(3);
    expect(result.fallbackTier).toBe(0);
    expect(result.degraded).toBe(false);
    expect(result.usage.totalTokenCount).toBe(0);
    expect(result.questions.map((q) => q.difficulty).sort()).toEqual([2, 3, 4]);
    for (const q of result.questions) {
      expect(q.provenance.source).toBe('GENERIC');
      expect(q.bankItemId).not.toBeNull();
    }
  });

  it('falls through every tier to AI_DRAFT (tier 4) when the bank has no candidates, and records usage', async () => {
    const { roleId, levelId } = await seedRoleAndLevel();
    // No blueprint published either -> defaultBlueprint() kicks in (also exercised here).
    const service = buildService();
    const setupData: InterviewSetupPayload = { jobPosition: roleId, level: levelId, techStacks: [] };
    const result = await service.selectForSession(setupData, userId);

    expect(result.degraded).toBe(true);
    expect(result.fallbackTier).toBe(4);
    expect(result.questions.length).toBeGreaterThan(0);
    expect(result.questions.every((q) => q.provenance.source === 'AI_DRAFT')).toBe(true);
    expect(result.usage.totalTokenCount).toBeGreaterThan(0);
    expect(result.warnings.some((w) => w.code === 'SELECTION_BLUEPRINT_FALLBACK')).toBe(true);
  });

  it('reports admin + user warnings and keeps working when AI is also unavailable (tier 5, no crash)', async () => {
    const { roleId, levelId } = await seedRoleAndLevel();
    const service = buildService();
    // Force the circuit open before AiAvailabilityService.isAvailable() is checked.
    for (let i = 0; i < 5; i += 1) {
      await new AiAvailabilityService().recordFailure('GENERATE_QUESTIONS');
    }

    const setupData: InterviewSetupPayload = { jobPosition: roleId, level: levelId, techStacks: [] };
    const result = await service.selectForSession(setupData, userId);

    expect(result.questions).toHaveLength(0);
    expect(result.fallbackTier).toBe(5);
    expect(result.warnings.some((w) => w.code === 'SELECTION_CAPACITY_EXHAUSTED')).toBe(true);
    expect(result.warnings.some((w) => w.code === 'SELECTION_QUESTION_COUNT_REDUCED' && w.audience === 'USER')).toBe(true);
  });
});
