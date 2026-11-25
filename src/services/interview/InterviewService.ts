// Tác dụng: Các thao tác phiên phỏng vấn không cần Outbox: tạo phiên (kiểm cổng báo cáo Fit, danh mục
//   role/level/technology), tạo phiên từ file JD, xem phiên, lịch sử, thống kê.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gọi từ: interview.controller.ts (createSession, createSessionFromJD, getSession, history, analytics, stream).
 * Các thao tác đổi trạng thái (sinh câu hỏi, nộp bài, lưu nháp, chấm lại) nằm ở InterviewWorkflowService (Outbox).
 * M1 (25/11/2026): đã gỡ luồng cũ generateQuestions / submitAnswers / saveProgress + State pattern (ADR 002 → 003).
 */
import { injectable, inject } from 'tsyringe';
import mongoose from 'mongoose';

import { IInterviewRepository } from '../../repositories/interfaces/IInterviewRepository';

import {
  IInterviewHistoryRepository,
  InterviewHistoryQuery,
  InterviewHistoryResult,
} from '../../repositories/interfaces/IInterviewHistoryRepository';

import {
  IInterviewAnalyticsRepository,
  InterviewAnalyticsQuery,
  InterviewAnalyticsResult,
} from '../../repositories/interfaces/IInterviewAnalyticsRepository';

import {
  InterviewSetupPayload,
  InterviewPracticeMode,
} from '../../domain/interview/types';

import Role from '../../models/role.model';
import Level from '../../models/level.model';
import Technology from '../../models/technology.model';
import JobRequirementProfile from '../../models/job-requirement-profile.model';

import { AppError } from '../../utils/AppError';

import {
  generationPrompt,
  minimizeText,
} from '../ai/prompt-security';

import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { ParseQualityGuard, rejectionError } from '../intake/ParseQualityGuard';

@injectable()
export class InterviewService {
  constructor(
    @inject('IInterviewRepository')
    private readonly interviewRepo: IInterviewRepository,

    @inject('IInterviewHistoryRepository')
    private readonly interviewHistoryRepo?: IInterviewHistoryRepository,

    @inject('IInterviewAnalyticsRepository')
    private readonly interviewAnalyticsRepo?: IInterviewAnalyticsRepository,

    @inject('IFitAssessmentRepository')
    private readonly fitAssessmentRepo?: IFitAssessmentRepository,
  ) {}

  async createInterviewSession(setupData: InterviewSetupPayload, userId: string) {
    let mode = setupData.mode;
    let targetJobTitle: string | undefined;
    if (setupData.fitAssessmentId) {
      const fit = await this.assertFitAssessmentAcknowledged(setupData.fitAssessmentId, userId, setupData.skipFitReport === true);
      mode = mode ?? fit?.recommendedMode;
      targetJobTitle = fit?.jobTitle;
    } else {
      mode = undefined;
    }
    if (!setupData.jdText) {
      await this.validateSetupTaxonomy(setupData);
    }
    const safeSetupData = {
      ...generationPrompt(setupData).data,

      ...(setupData.fitAssessmentId !== undefined
        ? { fitAssessmentId: setupData.fitAssessmentId }
        : {}),

      ...(mode !== undefined ? { mode } : {}),

      ...(targetJobTitle ? { targetJobTitle: minimizeText(targetJobTitle).slice(0, 120) } : {}),

      ...(setupData.language !== undefined
        ? { language: setupData.language }
        : {}),

      ...(setupData.secondsPerQuestion !== undefined
        ? {
            secondsPerQuestion:
              setupData.secondsPerQuestion,
          }
        : {}),

      ...(setupData.strategy !== undefined
        ? { strategy: setupData.strategy }
        : {}),
    };

    return this.interviewRepo
      .forOwner(userId)
      .create(safeSetupData, userId);
  }

  private async assertFitAssessmentAcknowledged(
    fitAssessmentId: string,
    userId: string,
    skipFitReport = false,
  ): Promise<{ recommendedMode?: InterviewPracticeMode; jobTitle?: string } | undefined> {
    if (!this.fitAssessmentRepo) return undefined;
    const assessment = await this.fitAssessmentRepo.findOwned(fitAssessmentId, userId);
    if (!assessment) {
      throw new AppError('Không tìm thấy đánh giá độ phù hợp', 404, 'FIT_ASSESSMENT_NOT_FOUND');
    }
    // Nguoi dung da chu dong tat bao cao do phu hop khi tai JD/CV: khong bat xac nhan da doc.
    if (!assessment.acknowledgedAt && !skipFitReport) {
      throw new AppError('Cần xác nhận đã đọc báo cáo độ phù hợp trước khi bắt đầu phỏng vấn', 409, 'FIT_NOT_ACKNOWLEDGED');
    }
    // Chuc danh chi de hien thi: loi tra cuu khong duoc chan viec tao phien.
    let jobTitle: string | undefined;
    if (assessment.jobProfileId && mongoose.connection.readyState === 1) {
      try {
        const jd = await JobRequirementProfile.findById(assessment.jobProfileId).select('interviewInsights.jobTitle').lean();
        jobTitle = jd?.interviewInsights?.jobTitle ?? undefined;
      } catch {
        jobTitle = undefined;
      }
    }
    return { recommendedMode: assessment.recommendedMode ?? undefined, jobTitle };
  }

  private async validateSetupTaxonomy(
    setupData: InterviewSetupPayload,
  ): Promise<void> {
    // P4-7: strategy ADAPTIVE = phong van hoi thoai theo luot (ConversationService), da bat.
    const [role, level] = await Promise.all([
      Role.findOne({
        _id: setupData.jobPosition,
        status: 'ACTIVE',
      }).lean(),

      Level.findOne({
        _id: setupData.level,
        status: 'ACTIVE',
      }).lean(),
    ]);

    if (!role) {
      throw new AppError(
        'Role không tồn tại hoặc không hoạt động',
        400,
        'SETUP_ROLE_INVALID',
      );
    }

    if (!level) {
      throw new AppError(
        'Level không tồn tại hoặc không hoạt động',
        400,
        'SETUP_LEVEL_INVALID',
      );
    }

    const technologyIds =
      setupData.techStacks ?? [];

    const activeTechnologies =
      await Technology.countDocuments({
        _id: { $in: technologyIds },
        status: 'ACTIVE',
        roles: role._id,
      });

    if (
      activeTechnologies !==
      technologyIds.length
    ) {
      throw new AppError(
        'Technology không tồn tại, không hoạt động hoặc không thuộc Role đã chọn',
        400,
        'SETUP_TECHNOLOGY_INVALID',
      );
    }
  }

  async createInterviewSessionFromJD(
    setupData: Omit<
      InterviewSetupPayload,
      'jdText'
    >,
    fileBuffer: Buffer,
    mimeType: string,
    userId: string,
  ) {
    const {
      FileParserFactory,
    } = await import(
      '../../utils/parsers/FileParserFactory'
    );

    let jdText: string;

    try {
      this.interviewRepo
        .forOwner(userId)
        .getOwnerId();

      jdText =
        await FileParserFactory
          .getParser(mimeType)
          .parse(fileBuffer);
    } finally {
      fileBuffer.fill(0);
    }

    // Cùng bộ chặn với /intake/jd: file không phải JD (hoặc là CV) bị từ chối trước khi tạo phiên.
    const guard = new ParseQualityGuard().evaluate(jdText, 'JD');
    if (!guard.accepted) throw rejectionError(guard.rejectReason!);

    return this.createInterviewSession(
      {
        ...setupData,
        jdText: minimizeText(jdText)
          .substring(0, 10000),
      },
      userId,
    );
  }

  async getInterviewSession(
    id: string,
    userId: string,
  ) {
    const session =
      await this.interviewRepo
        .forOwner(userId)
        .findById(id);

    if (!session) {
      throw new AppError(
        'Interview session not found',
        404,
        'INTERVIEW_NOT_FOUND',
      );
    }

    return session;
  }

  async getInterviewHistory(
    userId: string,
    query: InterviewHistoryQuery,
  ): Promise<InterviewHistoryResult> {
    if (!this.interviewHistoryRepo) {
      throw new AppError(
        'Interview history unavailable',
        500,
        'INTERVIEW_HISTORY_UNAVAILABLE',
      );
    }

    return this.interviewHistoryRepo.findHistory(
      userId,
      query,
    );
  }

  async getInterviewAnalytics(
    userId: string,
    query: InterviewAnalyticsQuery,
  ): Promise<InterviewAnalyticsResult> {
    if (!this.interviewAnalyticsRepo) {
      throw new AppError(
        'Interview analytics unavailable',
        500,
        'INTERVIEW_ANALYTICS_UNAVAILABLE',
      );
    }

    return this.interviewAnalyticsRepo.getAnalytics(
      userId,
      query,
    );
  }
}
