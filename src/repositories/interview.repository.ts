// Tác dụng: Repository chính cho InterviewSession/Question/Submission/EvaluationResult.
//   `forOwner(userId)` ép phạm vi chủ sở hữu; tạo/đọc phiên, history (lọc/sort/phân trang), analytics (aggregate).
//   Ghi trạng thái/câu trả lời/điểm nằm ở luồng Outbox (transaction trên model, M1 25/11/2026). Đăng ký cho 3 token: IInterviewRepository,
//   IInterviewHistoryRepository, IInterviewAnalyticsRepository.
import { Types } from 'mongoose';
import { keyPointReport } from '../services/conversation/AnswerAssessor';
import { crossCheckScore } from '../services/interview/score-cross-check';
import { LocalizedContent, ScoreCheckFlag } from '../domain/interview/types';
import {
  IInterviewHistoryRepository,
  InterviewHistoryQuery,
  InterviewHistoryResult
} from './interfaces/IInterviewHistoryRepository';

import {
  IInterviewRepository,
  InterviewEntity,
  InterviewQuestionEntity,
  InterviewSkillEvidence,
  toClarificationViews
} from './interfaces/IInterviewRepository';
import SkillNode from '../models/skill-node.model';

import {
  IInterviewAnalyticsRepository,
  InterviewAnalyticsQuery,
  InterviewAnalyticsResult
} from './interfaces/IInterviewAnalyticsRepository';

import { InterviewStatus } from '../domain/interview/types';
import { InterviewSetupPayload } from '../domain/interview/types';

import { InterviewSessionModel } from '../models/interview-session.model';
import { InterviewQuestionModel } from '../models/interview-question.model';
import { AppError } from '../utils/AppError';
import { summarizeConversation } from '../services/conversation/conversation-summary';

export class MongoInterviewRepository
  implements
    IInterviewRepository,
    IInterviewHistoryRepository,
    IInterviewAnalyticsRepository
{
  constructor(private readonly ownerId?: string) {}

  forOwner(ownerId: string): IInterviewRepository {
    if (!/^[a-f0-9]{24}$/i.test(ownerId)) {
      throw new AppError(
        'Authentication required',
        401,
        'AUTH_UNAUTHORIZED'
      );
    }

    return new MongoInterviewRepository(ownerId);
  }

  getOwnerId(): string {
    if (!this.ownerId) {
      throw new AppError(
        'Owner scope required',
        403,
        'AUTH_FORBIDDEN'
      );
    }

    return this.ownerId;
  }

  async create(
    data: InterviewSetupPayload,
    userId?: string
  ): Promise<InterviewEntity> {
    if (userId !== this.getOwnerId()) {
      throw new AppError(
        'Access denied',
        403,
        'AUTH_FORBIDDEN'
      );
    }

    const session = await InterviewSessionModel.create({
      userId,
      status: 'PENDING',
      setupData: data
    });

    return this.mapToEntity(session);
  }

  async findById(id: string): Promise<InterviewEntity | null> {
    const session = await InterviewSessionModel
      .findOne({
        _id: id,
        userId: this.getOwnerId()
      })
      .lean();

    if (!session) {
      if (await InterviewSessionModel.exists({ _id: id })) {
        throw new AppError(
          'Access denied',
          403,
          'AUTH_FORBIDDEN'
        );
      }

      return null;
    }

    const questions = await InterviewQuestionModel
      .find({ sessionId: id })
      .sort({ order: 1 })
      .lean();

    const entity = this.mapToEntity(session);

    entity.questions = questions.map((question) =>
      this.mapQuestionToEntity(question)
    );

    // Phase 4: phien da cham xong -> kem y chinh da neu / con thieu cua tung cau (y chinh la dap an goi y nen chi
    // lo ra SAU khi cham; cau ket CLOSING va cau khong co y chinh -> null).
    if (session.status === 'COMPLETED') {
      entity.questions.forEach((entityQuestion, index) => {
        entityQuestion.keyPointReview = buildKeyPointReview(questions[index]);
        // SCORE-1 (ADR 006): kiem cheo diem AI voi do phu y chinh (0 token, chi gan co, khong doi diem).
        entityQuestion.scoreCheckFlag = buildScoreCheckFlag(questions[index]);
      });
      entity.skillEvidence = await buildSkillEvidence(session.conversation);
    }

    return entity;
  }

  async findHistory(
    userId: string,
    query: InterviewHistoryQuery
  ): Promise<InterviewHistoryResult> {
    if (!/^[a-f0-9]{24}$/i.test(userId)) {
      throw new AppError(
        'Authentication required',
        401,
        'AUTH_UNAUTHORIZED'
      );
    }

    const filter: Record<string, unknown> = {
      userId
    };

    if (query.role) {
      filter['setupData.jobPosition'] = query.role;
    }

    if (query.level) {
      filter['setupData.level'] = query.level;
    }

    if (query.technology) {
      filter['setupData.techStacks'] = query.technology;
    }

    if (query.status) {
      filter.status = query.status;
    }

    if (query.from || query.to) {
      filter.createdAt = {
        ...(query.from ? { $gte: query.from } : {}),
        ...(query.to ? { $lt: query.to } : {})
      };
    }

    const skip = (query.page - 1) * query.limit;

    const sortDirection =
      query.sort === 'oldest' ? 1 : -1;

    const [sessions, total] = await Promise.all([
      InterviewSessionModel
        .find(filter)
        .select({
          _id: 1,
          'setupData.jobPosition': 1,
          'setupData.level': 1,
          'setupData.techStacks': 1,
          overallScore: 1,
          status: 1,
          failedStage: 1,
          abandonReason: 1,
          endedEarly: 1,
          createdAt: 1,
          updatedAt: 1
        })
        .sort({
          createdAt: sortDirection,
          _id: sortDirection
        })
        .skip(skip)
        .limit(query.limit)
        .lean(),

      InterviewSessionModel.countDocuments(filter)
    ]);

    return {
      items: sessions.map((session: any) => ({
        sessionId: session._id.toString(),
        role: session.setupData?.jobPosition,
        level: session.setupData?.level,
        technologies: Array.isArray(
          session.setupData?.techStacks
        )
          ? session.setupData.techStacks
          : [],
        score: session.overallScore ?? null,
        status: session.status as InterviewStatus,
        failedStage: session.failedStage ?? null,
        abandonReason: session.abandonReason ?? null,
        endedEarly: session.endedEarly === true,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt
      })),

      pagination: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.ceil(
          total / query.limit
        )
      }
    };
  }

  async getAnalytics(
    userId: string,
    query: InterviewAnalyticsQuery
  ): Promise<InterviewAnalyticsResult> {
    if (!Types.ObjectId.isValid(userId)) {
      throw new AppError('Authentication required', 401, 'AUTH_UNAUTHORIZED');
    }
    const match: Record<string, unknown> = {
      // DATA-1: aggregate KHONG tu ep kieu nhu find(), phai doi chuoi sang ObjectId truoc khi $match.
      userId: new Types.ObjectId(userId),
      status: 'COMPLETED',
      // M2: phien ket thuc som chi cham 2-4 cau, khong so sanh duoc voi phien du 5 cau -> khong tinh vao xu huong.
      endedEarly: { $ne: true },
      overallScore: {
        $gte: 0,
        $lte: 10
      }
    };

    if (query.role) {
      match['setupData.jobPosition'] = query.role;
    }

    if (query.level) {
      match['setupData.level'] = query.level;
    }

    if (query.technology) {
      match['setupData.techStacks'] = query.technology;
    }

    if (query.from || query.to) {
      match.createdAt = {
        ...(query.from
          ? { $gte: query.from }
          : {}),
        ...(query.to
          ? { $lt: query.to }
          : {})
      };
    }

    const dimensionNames = [
      'Technical Depth',
      'Problem Solving',
      'System Design & Best Practices',
      'Communication',
      'Practical Experience'
    ];

    type AnalyticsAggregation = {
      summaryOverall: Array<{
        totalCompleted: number;
        averageOverallScore: number | null;
      }>;

      summaryDimensions: Array<{
        _id: string;
        score: number | null;
      }>;

      dailyOverall: Array<{
        _id: string;
        overallScore: number | null;
      }>;

      dailyDimensions: Array<{
        _id: {
          date: string;
          name: string;
        };
        score: number | null;
      }>;
    };

    const [aggregation] =
      await InterviewSessionModel.aggregate<AnalyticsAggregation>([
        {
          $match: match
        },

        {
          $set: {
            bucketDate: {
              $dateToString: {
                date: '$createdAt',
                format: '%Y-%m-%d',
                timezone: 'UTC'
              }
            }
          }
        },

        {
          $facet: {
            summaryOverall: [
              {
                $group: {
                  _id: null,
                  totalCompleted: {
                    $sum: 1
                  },
                  averageOverallScore: {
                    $avg: '$overallScore'
                  }
                }
              }
            ],

            summaryDimensions: [
              {
                $unwind: '$dimensions'
              },

              {
                $match: {
                  'dimensions.name': {
                    $in: dimensionNames
                  },
                  'dimensions.score': {
                    $gte: 0,
                    $lte: 10
                  }
                }
              },

              {
                $group: {
                  _id: '$dimensions.name',
                  score: {
                    $avg: '$dimensions.score'
                  }
                }
              }
            ],

            dailyOverall: [
              {
                $group: {
                  _id: '$bucketDate',
                  overallScore: {
                    $avg: '$overallScore'
                  }
                }
              },

              {
                $sort: {
                  _id: 1
                }
              }
            ],

            dailyDimensions: [
              {
                $unwind: '$dimensions'
              },

              {
                $match: {
                  'dimensions.name': {
                    $in: dimensionNames
                  },
                  'dimensions.score': {
                    $gte: 0,
                    $lte: 10
                  }
                }
              },

              {
                $group: {
                  _id: {
                    date: '$bucketDate',
                    name: '$dimensions.name'
                  },
                  score: {
                    $avg: '$dimensions.score'
                  }
                }
              },

              {
                $sort: {
                  '_id.date': 1,
                  '_id.name': 1
                }
              }
            ]
          }
        }
      ]);

    const round = (
      value: number | null | undefined
    ): number | null =>
      typeof value === 'number'
        ? Number(value.toFixed(2))
        : null;

    const summaryOverall =
      aggregation?.summaryOverall?.[0];

    const summaryDimensions =
      new Map<string, number | null>(
        (
          aggregation?.summaryDimensions ?? []
        ).map(
          (
            item: {
              _id: string;
              score: number | null;
            }
          ) => [
            item._id,
            round(item.score)
          ]
        )
      );

    const dailyOverall =
      new Map<string, number | null>(
        (
          aggregation?.dailyOverall ?? []
        ).map(
          (
            item: {
              _id: string;
              overallScore: number | null;
            }
          ) => [
            item._id,
            round(item.overallScore)
          ]
        )
      );

    const dailyDimensions =
      new Map<
        string,
        Map<string, number | null>
      >();

    for (
      const item of
        aggregation?.dailyDimensions ?? []
    ) {
      const date = item._id.date;

      const dimensions =
        dailyDimensions.get(date) ??
        new Map<string, number | null>();

      dimensions.set(
        item._id.name,
        round(item.score)
      );

      dailyDimensions.set(
        date,
        dimensions
      );
    }

    const dates = Array.from(
      new Set([
        ...dailyOverall.keys(),
        ...dailyDimensions.keys()
      ])
    ).sort();

    return {
      summary: {
        totalCompleted:
          summaryOverall?.totalCompleted ?? 0,

        averageOverallScore:
          round(
            summaryOverall?.averageOverallScore
          ),

        dimensions:
          dimensionNames.map((name) => ({
            name,
            score:
              summaryDimensions.get(name) ??
              null
          }))
      },

      series: dates.map((date) => {
        const dimensions =
          dailyDimensions.get(date);

        return {
          date,

          overallScore:
            dailyOverall.get(date) ?? 0,

          dimensions:
            dimensionNames.map((name) => ({
              name,
              score:
                dimensions?.get(name) ??
                null
            }))
        };
      })
    };
  }

  private mapToEntity(doc: any): InterviewEntity {
    return {
      id: doc._id.toString(),
      // DATA-1: model luu ObjectId, entity tra chuoi hex de tang service so sanh voi actorId.
      userId: doc.userId?.toString(),
      status: doc.status as InterviewStatus,
      version: doc.version ?? 0,
      rubricVersion: doc.rubricVersion ?? 1,
      submissionVersion: doc.submissionVersion ?? 0,
      activeOperationId:
        doc.activeOperationId?.toString?.() ?? null,
      safeErrorCode: doc.safeErrorCode ?? null,
      failedStage: doc.failedStage ?? null,
      abandonedAt: doc.abandonedAt ?? null,
      abandonReason: doc.abandonReason ?? null,
      endedEarly: doc.endedEarly === true,
      setupData: doc.setupData,
      conversation: summarizeConversation(doc.conversation),
      overallScore: doc.overallScore,
      provisionalEvaluation: doc.provisionalEvaluation
        ? {
            overallScore: doc.provisionalEvaluation.overallScore,
            computedAt: doc.provisionalEvaluation.computedAt,
            items: (doc.provisionalEvaluation.items ?? []).map((item: any) => ({
              questionId: item.questionId.toString(),
              score: item.score,
              quality: item.quality,
              missingKeyPoints: item.missingKeyPoints ?? 0
            }))
          }
        : null,
      dimensions: doc.dimensions,
      learningPath: doc.learningPath,
      aiPromptVersions: doc.aiPromptVersions
        ? { generation: doc.aiPromptVersions.generation ?? null, evaluation: doc.aiPromptVersions.evaluation ?? null }
        : null,
      promptVersions: doc.promptVersions,
      metadata: doc.metadata,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      terminalAt: doc.terminalAt,
      contentPurgeAt: doc.contentPurgeAt,
      recordPurgeAt: doc.recordPurgeAt
    };
  }

  private mapQuestionToEntity(
    doc: any
  ): InterviewQuestionEntity {
    return {
      id: doc._id.toString(),
      sessionId: doc.sessionId.toString(),
      order: doc.order,
      difficulty: doc.difficulty,
      content: doc.content,
      candidateAnswer: doc.candidateAnswer,
      answerVersion: doc.answerVersion ?? 0,
      feedback: doc.feedback,
      score: doc.score,
      phase: doc.phase ?? null,
      contextLabel: doc.provenance?.contextLabel ?? null,
      source: doc.provenance?.source ?? null,
      requirementId: doc.provenance?.requirementId ?? null,
      kind: doc.kind ?? null,
      parentQuestionId: doc.parentQuestionId ? doc.parentQuestionId.toString() : null,
      interviewerLead: doc.interviewerLead ?? null,
      askedAt: doc.askedAt ?? null,
      answeredAt: doc.answeredAt ?? null,
      clarifications: toClarificationViews(doc.clarifications),
      interviewerReply: doc.interviewerReply ? { en: doc.interviewerReply.en, vi: doc.interviewerReply.vi } : null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
    };
  }
}

// F-03: doi chieu CV voi buoi phong van (0 token). Chi co khi phien hoi thoai co chup ky nang CV (phien JD+CV
// tao sau F-03); phien khong co CV -> null vi khong co gi de doi chieu.
//   notShown = CV ghi, cau hoi ve ky nang do co hoi, nhung khong cau tra loi nao dat (INFLATED, onCv = true).
//   hidden   = cau tra loi dat co the hien ky nang ma CV khong ghi (HIDDEN).
async function buildSkillEvidence(conversation: any): Promise<InterviewSkillEvidence | null> {
  if (!conversation || !Array.isArray(conversation.cvSkillIds)) return null;
  const signals: { skillId: string; disposition: string; onCv?: boolean | null }[] = conversation.skillSignals ?? [];
  const notShownIds = signals.filter((s) => s.disposition === 'INFLATED' && s.onCv === true).map((s) => s.skillId);
  const hiddenIds = signals.filter((s) => s.disposition === 'HIDDEN').map((s) => s.skillId);
  const ids = [...new Set([...notShownIds, ...hiddenIds])].filter((id) => /^[a-f0-9]{24}$/i.test(id));
  const nodes = ids.length
    ? await SkillNode.find({ _id: { $in: ids } }).select('name').lean<{ _id: unknown; name: LocalizedContent }[]>()
    : [];
  const nameById = new Map(nodes.map((node) => [String(node._id), node.name]));
  const toItems = (list: string[]) =>
    list.filter((id) => nameById.has(id)).map((id) => ({ skillId: id, name: nameById.get(id)! }));
  return { notShown: toItems(notShownIds), hidden: toItems(hiddenIds) };
}

// SCORE-1 (ADR 006): co lech giua diem AI va do phu y chinh cua mot cau; null = khong lech / khong kiem duoc.
function buildScoreCheckFlag(doc: any): ScoreCheckFlag | null {
  const check = crossCheckScore({
    aiScore: doc.score,
    answer: doc.candidateAnswer,
    expectedKeyPoints: (doc.expectedKeyPoints ?? []).map((kp: any) => ({
      label: { en: kp.label?.en ?? '', vi: kp.label?.vi ?? kp.label?.en ?? '' },
      weight: typeof kp.weight === 'number' ? kp.weight : 1,
      aliases: Array.isArray(kp.aliases) ? kp.aliases : [],
      misconceptions: Array.isArray(kp.misconceptions) ? kp.misconceptions : [],
    })),
    questionText: [doc.content?.en, doc.content?.vi],
    phase: doc.phase ?? null,
    kind: doc.kind ?? null,
  });
  return check?.flag ?? null;
}

// Phase 4: y chinh da neu / con thieu cua mot cau (0 token). Dung cung quy tac so khop voi AnswerAssessor
// (alias hoac >= 50% tu khoa nhan; tu da co trong cau hoi khong tinh).
function buildKeyPointReview(doc: any): { covered: LocalizedContent[]; missing: LocalizedContent[]; misconception: LocalizedContent[] } | null {
  if (doc.kind === 'CLOSING') return null;
  const keyPoints = (doc.expectedKeyPoints ?? []).map((kp: any) => ({
    label: { en: kp.label?.en ?? '', vi: kp.label?.vi ?? kp.label?.en ?? '' },
    weight: typeof kp.weight === 'number' ? kp.weight : 1,
    aliases: Array.isArray(kp.aliases) ? kp.aliases : [],
    misconceptions: Array.isArray(kp.misconceptions) ? kp.misconceptions : [],
  }));
  if (keyPoints.length === 0) return null;
  const report = keyPointReport({
    answer: doc.candidateAnswer,
    expectedKeyPoints: keyPoints,
    questionText: [doc.content?.en, doc.content?.vi],
  });
  if (report.length === 0) return null;
  return {
    covered: report.filter((item) => item.covered).map((item) => item.label),
    missing: report.filter((item) => !item.covered).map((item) => item.label),
    // F-01 (30/11/2026): y co dau hieu noi sai (la tap con cua missing).
    misconception: report.filter((item) => item.misconception).map((item) => item.label),
  };
}
