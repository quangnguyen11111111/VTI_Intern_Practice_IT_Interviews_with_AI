// Tác dụng: Kiểm thử 4.5 (Phase 4): tạo phiên JD+CV chụp yêu cầu JD (chức danh, cấp độ, kỹ năng bắt buộc) vào
//   setupData.jdSnapshot; chấm điểm dùng bản chụp nên xoá / sửa JD sau đó không làm mất ngữ cảnh; phiên cũ vẫn tra JD sống.
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { InterviewService, toJdSnapshot } from '../../src/services/interview/InterviewService';
import { InterviewOperationProcessor } from '../../src/services/interview/InterviewOperationProcessor';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import JobRequirementProfile from '../../src/models/job-requirement-profile.model';
import FitAssessment from '../../src/models/fit-assessment.model';
import { IInterviewRepository } from '../../src/repositories/interfaces/IInterviewRepository';
import { IFitAssessmentRepository } from '../../src/repositories/interfaces/IFitAssessmentRepository';

let replSet: MongoMemoryReplSet;
beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
});
afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});
beforeEach(async () => {
  await Promise.all([
    InterviewSessionModel.deleteMany({}),
    JobRequirementProfile.collection.deleteMany({}),
    FitAssessment.collection.deleteMany({}),
  ]);
});

const userId = new mongoose.Types.ObjectId().toString();
const INSIGHTS = {
  jobTitle: 'Backend Engineer (Node.js)',
  seniority: 'JUNIOR',
  mustHaveSkills: ['Node.js', 'PostgreSQL', ...Array.from({ length: 20 }, (_, i) => `Skill ${i}`)],
};

async function seedJdAndFit() {
  const jdId = new mongoose.Types.ObjectId();
  const fitId = new mongoose.Types.ObjectId();
  await JobRequirementProfile.collection.insertOne({ _id: jdId, ownerId: userId, interviewInsights: INSIGHTS });
  await FitAssessment.collection.insertOne({ _id: fitId, ownerId: userId, jobProfileId: jdId });
  return { jdId, fitId };
}

function capturingRepo(captured: { data?: any }): IInterviewRepository {
  const repo: Partial<IInterviewRepository> = {
    forOwner: () => repo as IInterviewRepository,
    getOwnerId: () => userId,
    create: async (data) => {
      captured.data = data;
      return { id: 'session-1', status: 'PENDING', version: 0, rubricVersion: 2, submissionVersion: 0, setupData: data } as any;
    },
  };
  return repo as IInterviewRepository;
}

const processor = () => new InterviewOperationProcessor({} as any, { publish() {}, subscribe() {}, unsubscribe() {} }, {} as any, {});
const evaluationContextOf = (sessionId: mongoose.Types.ObjectId) => (processor() as any).loadEvaluationContext(sessionId);

describe('4.5: bản chụp JD trong phiên', () => {
  it('tạo phiên JD+CV → setupData.jdSnapshot có chức danh, cấp độ, tối đa 15 kỹ năng bắt buộc', async () => {
    const { jdId, fitId } = await seedJdAndFit();
    const captured: { data?: any } = {};
    const fitRepo: Partial<IFitAssessmentRepository> = {
      findOwned: async () => ({ acknowledgedAt: new Date(), jobProfileId: jdId.toString() } as any),
    };
    const service = new InterviewService(capturingRepo(captured), undefined, undefined, fitRepo as IFitAssessmentRepository);
    await service.createInterviewSession({ fitAssessmentId: fitId.toString(), jdText: 'We are hiring a backend engineer with Node.js.' }, userId);

    expect(captured.data.jdSnapshot).toMatchObject({ jobTitle: INSIGHTS.jobTitle, seniority: 'JUNIOR' });
    expect(captured.data.jdSnapshot.mustHaveSkills).toHaveLength(15);
    expect(captured.data.jdSnapshot.mustHaveSkills.slice(0, 2)).toEqual(['Node.js', 'PostgreSQL']);
    expect(captured.data.jdSnapshot.capturedAt).toBeInstanceOf(Date);
    expect(captured.data.targetJobTitle).toBe(INSIGHTS.jobTitle);
  });

  it('chấm điểm dùng bản chụp: JD + FitAssessment đã bị xoá vẫn có ngữ cảnh đúng như lúc tạo phiên', async () => {
    const { jdId, fitId } = await seedJdAndFit();
    const session = await InterviewSessionModel.create({
      userId,
      status: 'EVALUATING',
      setupData: { fitAssessmentId: fitId.toString(), jdSnapshot: { ...toJdSnapshot(INSIGHTS) } },
    });
    // Nguoi dung xoa JD (cascade xoa FitAssessment) sau khi da tao phien.
    await JobRequirementProfile.collection.deleteOne({ _id: jdId });
    await FitAssessment.collection.deleteOne({ _id: fitId });

    const context = await evaluationContextOf(session._id);
    expect(context).toEqual({ position: INSIGHTS.jobTitle, seniority: 'JUNIOR', mustHaveSkills: INSIGHTS.mustHaveSkills.slice(0, 15), feedbackLanguage: 'VI' });
  });

  it('bản chụp không đổi khi JD bị sửa sau khi tạo phiên', async () => {
    const { jdId, fitId } = await seedJdAndFit();
    const session = await InterviewSessionModel.create({
      userId,
      status: 'EVALUATING',
      setupData: { fitAssessmentId: fitId.toString(), jdSnapshot: toJdSnapshot(INSIGHTS) },
    });
    await JobRequirementProfile.collection.updateOne(
      { _id: jdId },
      { $set: { 'interviewInsights.jobTitle': 'Data Engineer', 'interviewInsights.mustHaveSkills': ['Spark'] } }
    );
    const context = await evaluationContextOf(session._id);
    expect(context.position).toBe(INSIGHTS.jobTitle);
    expect(context.mustHaveSkills).toContain('Node.js');
  });

  it('phiên cũ (chưa có bản chụp) vẫn tra JD sống; JD đã xoá → chỉ còn ngôn ngữ nhận xét (P3-11)', async () => {
    const { jdId, fitId } = await seedJdAndFit();
    const legacy = await InterviewSessionModel.create({ userId, status: 'EVALUATING', setupData: { fitAssessmentId: fitId.toString() } });
    expect((await evaluationContextOf(legacy._id)).position).toBe(INSIGHTS.jobTitle);

    await JobRequirementProfile.collection.deleteOne({ _id: jdId });
    expect(await evaluationContextOf(legacy._id)).toEqual({ feedbackLanguage: 'VI' });
  });

  it('toJdSnapshot cắt độ dài, bỏ kỹ năng rỗng / không phải chuỗi, che dòng có thông tin liên hệ', () => {
    const snapshot = toJdSnapshot({
      jobTitle: 'x'.repeat(300),
      seniority: '   ',
      mustHaveSkills: ['React', '', 42, 'Email: hr@example.com', 'y'.repeat(200)],
    });
    expect(snapshot.jobTitle).toHaveLength(120);
    expect(snapshot.seniority).toBeNull();
    expect(snapshot.mustHaveSkills[0]).toBe('React');
    expect(snapshot.mustHaveSkills).not.toContain('Email: hr@example.com');
    expect(snapshot.mustHaveSkills.some((skill) => skill.includes('REDACTED'))).toBe(false);
    expect(snapshot.mustHaveSkills).toHaveLength(2);
    expect(snapshot.mustHaveSkills.every((skill) => skill.length <= 80)).toBe(true);
  });
});
