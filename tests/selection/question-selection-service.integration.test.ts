// Tác dụng: Kiểm thử chọn câu hỏi từ ngân hàng cho một phiên.
import 'reflect-metadata';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { QuestionSelectionService } from '../../src/services/selection/QuestionSelectionService';
import { UserSkillProfileService } from '../../src/services/selection/UserSkillProfileService';
import { CvGroundedQuestionBuilder } from '../../src/services/selection/CvGroundedQuestionBuilder';
import { AiAvailabilityService } from '../../src/services/ai/AiAvailabilityService';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';
import { QuestionBankItemRepository } from '../../src/repositories/question-bank-item.repository';
import { InterviewBlueprintRepository } from '../../src/repositories/interview-blueprint.repository';
import { CandidateProfileRepository } from '../../src/repositories/candidate-profile.repository';
import { JobRequirementProfileRepository } from '../../src/repositories/job-requirement-profile.repository';
import { FitAssessmentRepository } from '../../src/repositories/fit-assessment.repository';
import { SkillNodeRepository } from '../../src/repositories/skill-node.repository';
import QuestionBankItem from '../../src/models/question-bank-item.model';
import InterviewBlueprint from '../../src/models/interview-blueprint.model';
import Role from '../../src/models/role.model';
import Level from '../../src/models/level.model';
import { InterviewSetupPayload } from '../../src/domain/interview/types';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { toQuestionDoc } from '../../src/services/conversation/conversation-builder';
import { AiSettingsModel } from '../../src/models/ai-settings.model';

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
    InterviewSessionModel.deleteMany({}),
    InterviewQuestionModel.deleteMany({}),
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
      questionCount: 5,
      difficultyMatrix: { 1: 0, 2: 2, 3: 2, 4: 1, 5: 0 },
      typeQuota: {},
      minTechCoverage: 0,
      recencyCooldownSessions: 3,
      probeBudget: 5,
    });
    for (const [index, difficulty] of [2, 2, 3, 3, 4].entries()) {
      await QuestionBankItem.create({
        code: `BE-Q-${index}-${difficulty}`,
        content: { en: `Question ${index} d${difficulty}`, vi: `Câu hỏi ${index} d${difficulty}` },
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

    expect(result.questions).toHaveLength(5);
    expect(result.fallbackTier).toBe(0);
    expect(result.degraded).toBe(false);
    expect(result.usage.totalTokenCount).toBe(0);
    expect(result.questions.map((q) => q.difficulty).sort()).toEqual([2, 2, 3, 3, 4]);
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

  describe('JD + CV session (interview plan)', () => {
    const skillClaimed = new mongoose.Types.ObjectId();
    const skillGap = new mongoose.Types.ObjectId();
    const otherRole = new mongoose.Types.ObjectId();

    function fakeRepos(mode: 'TARGET' | 'GAP_FOCUSED' = 'TARGET', tailoredCv: unknown = null) {
      const fitAssessment = {
        _id: new mongoose.Types.ObjectId(),
        candidateProfileId: new mongoose.Types.ObjectId(),
        jobProfileId: new mongoose.Types.ObjectId(),
        learningPlan: [{ skillId: skillGap, gapScore: 0.8 }],
        recommendedMode: mode,
        tailoredCv,
        gapActions: [],
        breakdown: [],
      };
      const cv = {
        skills: [{ skillId: skillClaimed }],
        projects: [{ title: 'Payment Gateway', summary: 'Built payments', skillIds: [skillClaimed], role: null }],
        experiences: [],
        interviewInsights: {
          currentTitle: 'Backend Developer',
          seniority: 'JUNIOR',
          summary: 'Backend dev',
          techStack: { languages: [], frameworks: [], databases: [], cloudDevops: [], tools: [] },
          projectHighlights: [
            { name: 'Payment Gateway', role: null, teamSize: null, technologies: ['Node.js'], responsibilities: null, challenges: 'Idempotent retries' },
          ],
          gapsToVerify: [],
          interviewFocusAreas: [],
        },
      };
      const jd = {
        requirements: [
          { id: 'REQ-1', rawLabel: 'Node.js REST API', skillIds: [skillClaimed], necessity: 'MUST', minYears: null, weight: 1, category: 'TECH' },
          { id: 'REQ-2', rawLabel: 'Kafka event streaming', skillIds: [skillGap], necessity: 'MUST', minYears: null, weight: 0.9, category: 'TECH' },
        ],
        responsibilities: ['Design payment reconciliation jobs'],
        interviewInsights: {
          jobTitle: 'Backend Engineer',
          seniority: 'JUNIOR',
          summary: 'Payments team',
          mustHaveSkills: ['Node.js', 'Kafka'],
          niceToHaveSkills: [],
          domainKnowledge: [],
          interviewFocusAreas: [{ topic: 'Xử lý giao dịch trùng lặp', reason: null, priority: 'HIGH' }],
        },
      };
      return {
        fitAssessmentRepository: { findOwned: async () => fitAssessment },
        candidateProfileRepository: { findById: async () => cv },
        jobRequirementProfileRepository: { findById: async () => jd },
        fitAssessmentId: fitAssessment._id.toString(),
      };
    }

    function buildJdCvService(mode: 'TARGET' | 'GAP_FOCUSED' = 'TARGET', tailoredCv: unknown = null, skillNodeRepository: unknown = new SkillNodeRepository()) {
      const repos = fakeRepos(mode, tailoredCv);
      const service = new QuestionSelectionService(
        new QuestionBankItemRepository(),
        new InterviewBlueprintRepository(),
        repos.candidateProfileRepository as never,
        repos.jobRequirementProfileRepository as never,
        repos.fitAssessmentRepository as never,
        skillNodeRepository as never,
        new UserSkillProfileService(),
        new CvGroundedQuestionBuilder(),
        new AiAvailabilityService(),
        new MockAiProvider()
      );
      return { service, fitAssessmentId: repos.fitAssessmentId };
    }

    async function seedBank(levelId: string) {
      // Gan cho role KHAC va khong gan cong nghe: chi khop qua ky nang JD.
      const base = {
        roleIds: [otherRole],
        levelIds: [levelId],
        technologyIds: [],
        type: 'PRACTICAL',
        estimatedSeconds: 120,
        modelAnswer: { en: 'answer', vi: 'trả lời' },
        source: 'CURATED',
        status: 'PUBLISHED',
      };
      await QuestionBankItem.create({ ...base, code: 'JD-CLAIMED', content: { en: 'Explain REST idempotency in Node.js', vi: 'Idempotency REST trong Node.js' }, skillIds: [skillClaimed], difficulty: 2 });
      await QuestionBankItem.create({ ...base, code: 'JD-GAP', content: { en: 'How does Kafka guarantee ordering?', vi: 'Kafka đảm bảo thứ tự thế nào?' }, skillIds: [skillGap], difficulty: 3 });
    }

    it('builds a 5-question interview in phase order, bank questions matched by JD skills, AI-personalised the rest', async () => {
      const { roleId, levelId } = await seedRoleAndLevel();
      await seedBank(levelId);
      const { service, fitAssessmentId } = buildJdCvService();

      const result = await service.selectForSession(
        { jobPosition: roleId, level: levelId, techStacks: [], fitAssessmentId, mode: 'TARGET' },
        userId
      );

      expect(result.questions).toHaveLength(5);
      expect(result.questions.map((q) => q.phase)).toEqual(['OPENING', 'CV_DEEP_DIVE', 'JD_TECHNICAL', 'JD_TECHNICAL', 'SCENARIO']);
      expect(result.questions.map((q) => q.order)).toEqual([1, 2, 3, 4, 5]);
      const bankCodes = result.questions.filter((q) => q.bankItemId).map((q) => q.content.en);
      expect(bankCodes).toEqual(['Explain REST idempotency in Node.js', 'How does Kafka guarantee ordering?']);
      expect(result.questions[2].provenance.source).toBe('VERIFY_CLAIMED');
      expect(result.questions[3].provenance.source).toBe('PROBE_GAP');
      expect(result.questions[3].provenance.contextLabel?.vi).toContain('Kafka');
      expect(result.questions[1].provenance.contextLabel?.vi).toContain('Payment Gateway');
      expect(result.questions[1].provenance.source).toBe('CV_GROUNDED');
      expect(result.questions.every((q) => q.expectedKeyPoints.length > 0 || q.bankItemId)).toBe(true);
      expect(result.usage.totalTokenCount).toBeGreaterThan(0);
      expect(result.fallbackTier).toBe(0);
    });

    it('falls back to 0-token templates grounded in the CV/JD when AI is unavailable', async () => {
      const { roleId, levelId } = await seedRoleAndLevel();
      await seedBank(levelId);
      for (let i = 0; i < 5; i += 1) await new AiAvailabilityService().recordFailure('GENERATE_QUESTIONS');
      const { service, fitAssessmentId } = buildJdCvService();

      const result = await service.selectForSession(
        { jobPosition: roleId, level: levelId, techStacks: [], fitAssessmentId },
        userId
      );

      expect(result.questions).toHaveLength(5);
      expect(result.usage.totalTokenCount).toBe(0);
      expect(result.fallbackTier).toBe(2);
      expect(result.questions[0].content.vi).toContain('Backend Engineer');
      expect(result.questions[1].content.vi).toContain('Payment Gateway');
      expect(result.questions[1].content.vi).toContain('Idempotent retries');
      expect(result.questions[4].content.vi).toContain('Xử lý giao dịch trùng lặp');
    });

    it('conversation mode: opening is a 0-token JD-grounded greeting, bank slots are re-picked lazily per turn', async () => {
      const { roleId, levelId } = await seedRoleAndLevel();
      await seedBank(levelId);
      const { service, fitAssessmentId } = buildJdCvService();
      const setup = { jobPosition: roleId, level: levelId, techStacks: [], fitAssessmentId, mode: 'TARGET' as const };

      const result = await service.selectForSession(setup, userId, undefined, { conversation: true });

      expect(result.questions).toHaveLength(5);
      expect(result.slots?.map((s) => s.fill)).toEqual(['PERSONALIZED', 'PERSONALIZED', 'BANK', 'BANK', 'PERSONALIZED']);
      // F-03: tra ve ky nang CV de phien chup lai (phan biet CONFIRMED / HIDDEN).
      expect(result.cvSkillIds).toEqual([skillClaimed.toString()]);
      // Cau mo dau la mau (khong phai cau Mock AI), neu vi tri va ky nang trong tam cua JD.
      expect(result.questions[0].content.vi).not.toContain('[Mock');
      expect(result.questions[0].content.vi).toContain('Backend Engineer');
      expect(result.questions[0].content.vi).toContain('Node.js');
      expect(result.questions[1].content.vi).toContain('[Mock CV_DEEP_DIVE');

      // Chon tre: da hoi cau REST -> o ky thuat tiep theo lay cau Kafka (ky nang JD), co nhan yeu cau JD.
      const claimed = result.questions[2].bankItemId!;
      const pick = await service.pickAdaptiveBankQuestion({
        setupData: setup,
        userId,
        sessionId: new mongoose.Types.ObjectId().toString(),
        slot: { index: 3, phase: 'JD_TECHNICAL', targetSource: 'PROBE_GAP', targetDifficulty: 3, preferredTypes: ['PRACTICAL'] },
        excludeBankItemIds: [claimed],
        askedSkillIds: [skillClaimed.toString()],
        skillSignals: [],
      });
      expect(pick?.content.en).toBe('How does Kafka guarantee ordering?');
      expect(pick?.provenance.contextLabel?.vi).toContain('Kafka');

      // Het cau trong kho -> null (caller dung ban du phong / bo o).
      const none = await service.pickAdaptiveBankQuestion({
        setupData: setup,
        userId,
        sessionId: new mongoose.Types.ObjectId().toString(),
        slot: { index: 3, phase: 'JD_TECHNICAL', targetSource: 'PROBE_GAP', targetDifficulty: 3, preferredTypes: [] },
        excludeBankItemIds: [claimed, pick!.bankItemId!],
        askedSkillIds: [],
        skillSignals: [],
      });
      expect(none).toBeNull();
    });

    // MATCH-4: người dùng sửa CV theo JD rồi mới luyện → hỏi theo bản đã sửa.
    it('asks about the sentence the user added to the tailored CV, and counts its skill as claimed', async () => {
      const { roleId, levelId } = await seedRoleAndLevel();
      await seedBank(levelId);
      const entry = { subtitle: '', period: '', technologies: [] as string[] };
      const tailoredCv = {
        headline: 'Backend Developer', summary: '', skills: ['Node.js', 'Kafka'], achievements: [], experiences: [],
        projects: [{ ...entry, title: 'Payment Gateway', bullets: ['Built payments', 'Dùng Kafka đối soát giao dịch mỗi đêm'] }],
        educations: [], certifications: [], languages: [], updatedAt: new Date(),
      };
      const nodes = [
        { _id: skillClaimed, code: 'NODEJS', name: { en: 'Node.js', vi: 'Node.js' }, aliases: ['node.js'] },
        { _id: skillGap, code: 'KAFKA', name: { en: 'Kafka', vi: 'Kafka' }, aliases: ['kafka'] },
      ];
      const { service, fitAssessmentId } = buildJdCvService('TARGET', tailoredCv, { findAllActive: async () => nodes });
      for (let i = 0; i < 5; i += 1) await new AiAvailabilityService().recordFailure('GENERATE_QUESTIONS');

      const result = await service.selectForSession(
        { jobPosition: roleId, level: levelId, techStacks: [], fitAssessmentId },
        userId,
        undefined,
        { conversation: true }
      );

      const deepDive = result.questions[1];
      expect(deepDive.phase).toBe('CV_DEEP_DIVE');
      expect(deepDive.content.vi).toContain('bạn viết: "Dùng Kafka đối soát giao dịch mỗi đêm"');
      expect(deepDive.provenance).toMatchObject({ source: 'CV_GROUNDED', cvProjectIndex: 0 });
      expect(deepDive.provenance.contextLabel?.vi).toBe('Câu mới trong CV: Payment Gateway');
      // Kafka giờ là kỹ năng CV tự nhận (trả lời yếu → INFLATED ở trang kết quả), không còn là lỗ hổng.
      expect([...result.cvSkillIds!].sort()).toEqual([skillClaimed, skillGap].map(String).sort());
      expect(result.questions.filter((q) => q.bankItemId).every((q) => q.provenance.source === 'VERIFY_CLAIMED')).toBe(true);

      // MATCH-5: buổi trước đã trả lời câu này → buổi sau hỏi dự án; chưa trả lời (bỏ dở) thì vẫn hỏi lại.
      const setup = { jobPosition: roleId, level: levelId, techStacks: [], fitAssessmentId };
      const previous = await InterviewSessionModel.collection.insertOne({ userId, setupData: { fitAssessmentId }, createdAt: new Date() });
      const doc = await InterviewQuestionModel.create(
        toQuestionDoc(deepDive, {
          id: new mongoose.Types.ObjectId(), sessionId: previous.insertedId, order: 2, answerVersion: 1, kind: 'MAIN',
          interviewerLead: null, followUps: [], askedAt: new Date(),
        })
      );
      const deepDiveOf = async () =>
        (await service.selectForSession(setup, userId, undefined, { conversation: true })).questions[1].provenance.contextLabel?.vi;
      expect(await deepDiveOf()).toBe('Câu mới trong CV: Payment Gateway');
      await InterviewQuestionModel.updateOne({ _id: doc._id }, { answeredAt: new Date() });
      expect(await deepDiveOf()).toBe('Dự án: Payment Gateway');
    });

    it('fills missing JD technical questions with JD requirements when the bank has nothing for the JD skills', async () => {
      const { roleId, levelId } = await seedRoleAndLevel();
      const { service, fitAssessmentId } = buildJdCvService('GAP_FOCUSED');

      const result = await service.selectForSession(
        { jobPosition: roleId, level: levelId, techStacks: [], fitAssessmentId },
        userId
      );

      expect(result.questions).toHaveLength(5);
      expect(result.questions.every((q) => q.bankItemId === null)).toBe(true);
      expect(result.warnings.some((w) => w.code === 'SELECTION_BANK_SHORTAGE_JD')).toBe(true);
      const technical = result.questions.filter((q) => q.phase === 'JD_TECHNICAL');
      expect(technical.length).toBeGreaterThan(0);
      expect(technical.some((q) => q.provenance.requirementId === 'REQ-2')).toBe(true);
    });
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
