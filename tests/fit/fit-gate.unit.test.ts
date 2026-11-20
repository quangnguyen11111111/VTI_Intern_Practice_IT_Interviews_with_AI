// Tác dụng: Kiểm thử cổng chặn: phải có đánh giá Fit trước khi phỏng vấn theo JD/CV.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { InterviewService } from '../../src/services/interview/InterviewService';
import { IInterviewRepository } from '../../src/repositories/interfaces/IInterviewRepository';
import { IFitAssessmentRepository } from '../../src/repositories/interfaces/IFitAssessmentRepository';
import { IAiProvider } from '../../src/domain/interview/types';
import { AppError } from '../../src/utils/AppError';

const userId = new mongoose.Types.ObjectId().toString();
const fitAssessmentId = new mongoose.Types.ObjectId().toString();

function stubInterviewRepo(): IInterviewRepository {
  const repo: Partial<IInterviewRepository> = {
    forOwner: () => repo as IInterviewRepository,
    getOwnerId: () => userId,
    create: async (data) => ({ id: 'session-1', status: 'PENDING', version: 0, rubricVersion: 1, submissionVersion: 0, setupData: data }) as any,
  };
  return repo as IInterviewRepository;
}

const stubAiProvider = {} as IAiProvider;

describe('InterviewService — Phase 1 fit gate (P1-20)', () => {
  it('rejects session creation with FIT_NOT_ACKNOWLEDGED when the assessment has not been acknowledged', async () => {
    const fitAssessmentRepo: Partial<IFitAssessmentRepository> = {
      findOwned: async () => ({ acknowledgedAt: null } as any),
    };
    const service = new InterviewService(
      stubInterviewRepo(),
      stubAiProvider,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      fitAssessmentRepo as IFitAssessmentRepository
    );

    await expect(
      service.createInterviewSession({ fitAssessmentId }, userId)
    ).rejects.toMatchObject({ statusCode: 409, code: 'FIT_NOT_ACKNOWLEDGED' } satisfies Partial<AppError>);
  });

  it('rejects with FIT_ASSESSMENT_NOT_FOUND when the assessment does not belong to the user', async () => {
    const fitAssessmentRepo: Partial<IFitAssessmentRepository> = {
      findOwned: async () => null,
    };
    const service = new InterviewService(
      stubInterviewRepo(),
      stubAiProvider,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      fitAssessmentRepo as IFitAssessmentRepository
    );

    await expect(
      service.createInterviewSession({ fitAssessmentId }, userId)
    ).rejects.toMatchObject({ statusCode: 404, code: 'FIT_ASSESSMENT_NOT_FOUND' } satisfies Partial<AppError>);
  });

  it('proceeds to create the session once the assessment is acknowledged', async () => {
    const fitAssessmentRepo: Partial<IFitAssessmentRepository> = {
      findOwned: async () => ({ acknowledgedAt: new Date() } as any),
    };
    const service = new InterviewService(
      stubInterviewRepo(),
      stubAiProvider,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      fitAssessmentRepo as IFitAssessmentRepository
    );

    const session = await service.createInterviewSession(
      { fitAssessmentId, jdText: 'We are hiring a backend engineer with Node.js experience.' },
      userId
    );
    expect(session.id).toBe('session-1');
  });

  it('allows an unacknowledged assessment when the user turned the fit report off (skipFitReport)', async () => {
    const fitAssessmentRepo: Partial<IFitAssessmentRepository> = {
      findOwned: async () => ({ acknowledgedAt: null, recommendedMode: 'GAP_FOCUSED' } as any),
    };
    const service = new InterviewService(
      stubInterviewRepo(),
      stubAiProvider,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      fitAssessmentRepo as IFitAssessmentRepository
    );

    const session = await service.createInterviewSession(
      { fitAssessmentId, skipFitReport: true, jdText: 'We are hiring a backend engineer with Node.js experience.' },
      userId
    );
    expect(session.id).toBe('session-1');
    expect((session as any).setupData.mode).toBe('GAP_FOCUSED');
    expect((session as any).setupData).not.toHaveProperty('skipFitReport');
  });

  it('still requires ownership when skipFitReport is set', async () => {
    const fitAssessmentRepo: Partial<IFitAssessmentRepository> = {
      findOwned: async () => null,
    };
    const service = new InterviewService(
      stubInterviewRepo(),
      stubAiProvider,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      fitAssessmentRepo as IFitAssessmentRepository
    );

    await expect(
      service.createInterviewSession({ fitAssessmentId, skipFitReport: true }, userId)
    ).rejects.toMatchObject({ statusCode: 404, code: 'FIT_ASSESSMENT_NOT_FOUND' } satisfies Partial<AppError>);
  });

  it('skips the gate entirely when no fitAssessmentId is present (MANUAL/JD flows unaffected)', async () => {
    const service = new InterviewService(stubInterviewRepo(), stubAiProvider);
    const session = await service.createInterviewSession({ jdText: 'Looking for a Python developer.' }, userId);
    expect(session.id).toBe('session-1');
  });
});
