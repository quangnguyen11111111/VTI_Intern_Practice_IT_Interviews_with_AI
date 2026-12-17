// Tác dụng: Đọc dữ liệu đầu vào cho việc chọn câu hỏi: ngữ cảnh JD/CV/Fit (kỹ năng JD, kỹ năng CV,
//   lỗ hổng), tên kỹ năng, mức phạt câu đã hỏi gần đây, cấp độ lân cận, độ khó theo cấp độ, câu hỏi nối
//   tiếp của câu trong kho. CV lấy theo bản "CV theo JD" đã sửa nếu có (edited-cv.ts, MATCH-4).
//   Chỉ đọc DB, không quyết định chọn câu nào.
import mongoose from 'mongoose';
import { ICandidateProfileRepository } from '../../repositories/interfaces/ICandidateProfileRepository';
import { IJobRequirementProfileRepository } from '../../repositories/interfaces/IJobRequirementProfileRepository';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { ISkillNodeRepository } from '../../repositories/interfaces/ISkillNodeRepository';
import { InterviewQuestionModel } from '../../models/interview-question.model';
import { InterviewSessionModel } from '../../models/interview-session.model';
import Level, { ILevel } from '../../models/level.model';
import QuestionBankItem from '../../models/question-bank-item.model';
import { IFitAssessment } from '../../models/fit-assessment.model';
import { IJobRequirementProfile } from '../../models/job-requirement-profile.model';
import { LEVEL_RANK } from '../fit/FitEngine';
import { InterviewSetupPayload } from '../../domain/interview/types';
import { CvGroundedCvInput, CvGroundedInsightInput, SkillLabel } from './CvGroundedQuestionBuilder';
import { difficultyForSeniority } from './InterviewPlanBuilder';
import { SelectionClassificationContext, emptyClassificationContext } from './types';
import { buildInterviewBriefing } from './question-briefing';
import { HEX24 } from './selection-helpers';
import { EditedCv, InterviewCv, loadEditedCv } from './edited-cv';

export interface LoadedContext {
  ctx: SelectionClassificationContext;
  cvInput: CvGroundedCvInput | null;
  briefing: string | null;
  fitAssessment: IFitAssessment | null;
  // CV dùng để phỏng vấn: bản người dùng đã sửa theo JD nếu có, không thì hồ sơ gốc.
  cv: InterviewCv | null;
  // Phần người dùng đã sửa (câu mới viết, kỹ năng mới ghi); null = dùng hồ sơ gốc.
  editedCv: EditedCv | null;
  jd: IJobRequirementProfile | null;
}

export type BankFollowUp = {
  whenCoverageBelow: number;
  text: { en: string; vi: string };
  // F-06: muc dich + y chinh nham toi (xem IQuestionFollowUp).
  purpose?: 'GAP' | 'DEEPEN';
  targetKeyPointId?: string | null;
};

export class SelectionDataLoader {
  constructor(
    private readonly fitAssessmentRepository: IFitAssessmentRepository,
    private readonly candidateProfileRepository: ICandidateProfileRepository,
    private readonly jobRequirementProfileRepository: IJobRequirementProfileRepository,
    private readonly skillNodeRepository: ISkillNodeRepository
  ) {}

  // Ban chup followUps cua cac cau kho (de quyet dinh hoi noi tiep 0 token o tung luot).
  async loadBankFollowUps(bankItemIds: string[]): Promise<Map<string, BankFollowUp[]>> {
    const ids = bankItemIds.filter((id) => HEX24.test(id));
    const result = new Map<string, BankFollowUp[]>();
    if (ids.length === 0) return result;
    const items = await QuestionBankItem.find({ _id: { $in: ids } }).select('followUps').lean();
    for (const item of items) {
      result.set(
        String(item._id),
        (item.followUps ?? [])
          .filter((f) => f.text?.en && f.text?.vi)
          .map((f) => ({
            whenCoverageBelow: f.whenCoverageBelow,
            text: { en: f.text.en, vi: f.text.vi },
            purpose: f.purpose ?? 'GAP',
            targetKeyPointId: f.targetKeyPointId ?? null,
          }))
      );
    }
    return result;
  }

  async difficultyForLevel(levelId?: string): Promise<number | null> {
    if (!levelId) return null;
    const level = await Level.findById(levelId).select('code').lean<ILevel>();
    return level ? difficultyForSeniority(level.code) : null;
  }

  async loadClassificationContext(
    setupData: InterviewSetupPayload,
    userId: string
  ): Promise<LoadedContext> {
    const ctx = emptyClassificationContext();
    const empty: LoadedContext = { ctx, cvInput: null, briefing: null, fitAssessment: null, cv: null, editedCv: null, jd: null };
    if (!setupData.fitAssessmentId) return empty;

    const fitAssessment = await this.fitAssessmentRepository.findOwned(setupData.fitAssessmentId, userId);
    if (!fitAssessment) return empty;

    const [profile, jd] = await Promise.all([
      this.candidateProfileRepository.findById(fitAssessment.candidateProfileId.toString()),
      this.jobRequirementProfileRepository.findById(fitAssessment.jobProfileId.toString()),
    ]);

    const editedCv = await loadEditedCv(fitAssessment, profile, jd, this.skillNodeRepository);
    const cv: InterviewCv | null = editedCv?.cv ?? profile;

    if (jd) {
      for (const requirement of jd.requirements) {
        for (const skillId of requirement.skillIds) {
          const id = skillId.toString();
          ctx.jdSkillIds.add(id);
          const existing = ctx.bestRequirementBySkillId.get(id);
          if (!existing || requirement.weight > existing.weight) {
            ctx.bestRequirementBySkillId.set(id, { id: requirement.id, weight: requirement.weight });
          }
        }
      }
    }

    if (cv) {
      for (const skill of cv.skills) ctx.cvSkillIds.add(skill.skillId.toString());
    }

    if (fitAssessment) {
      for (const item of fitAssessment.learningPlan) {
        const id = item.skillId.toString();
        const existing = ctx.fitGapBySkillId.get(id) ?? 0;
        if (item.gapScore > existing) ctx.fitGapBySkillId.set(id, item.gapScore);
      }
    }

    const cvInsights = cv?.interviewInsights ?? null;
    const jdInsights = jd?.interviewInsights ?? null;
    const insights: CvGroundedInsightInput | null =
      cvInsights || jdInsights
        ? {
            projectHighlights: (cvInsights?.projectHighlights ?? []).map((h) => ({
              name: h.name,
              technologies: h.technologies ?? [],
              challenges: h.challenges ?? null,
            })),
            focusAreas: [
              ...(jdInsights?.interviewFocusAreas ?? []).map((f) => ({ topic: f.topic, priority: f.priority, origin: 'JD' as const })),
              ...(cvInsights?.interviewFocusAreas ?? []).map((f) => ({ topic: f.topic, priority: f.priority, origin: 'CV' as const })),
            ],
            gapsToVerify: cvInsights?.gapsToVerify ?? [],
          }
        : null;

    const cvInput: CvGroundedCvInput | null = cv || insights
      ? {
          projects: (cv?.projects ?? []).map((p) => ({ title: p.title, summary: p.summary, skillIds: p.skillIds.map((id) => id.toString()) })),
          experiences: (cv?.experiences ?? []).map((e) => ({ title: e.title, company: e.company, skillIds: e.skillIds.map((id) => id.toString()) })),
          insights,
        }
      : null;

    return { ctx, cvInput, briefing: buildInterviewBriefing(cvInsights, jdInsights), fitAssessment, cv, editedCv, jd };
  }

  async loadSkillLabels(): Promise<Map<string, SkillLabel>> {
    const nodes = await this.skillNodeRepository.findAllActive();
    const map = new Map<string, SkillLabel>();
    for (const node of nodes) {
      map.set((node._id as mongoose.Types.ObjectId).toString(), { en: node.name.en, vi: node.name.vi });
    }
    return map;
  }

  async buildRecencyMap(
    userId: string,
    cooldownSessions: number,
    currentSessionId?: string
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (cooldownSessions <= 0 || !mongoose.isValidObjectId(userId)) return map;

    const filter: Record<string, unknown> = { userId };
    if (currentSessionId) filter._id = { $ne: currentSessionId };
    const sessions = await InterviewSessionModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(cooldownSessions)
      .select('_id')
      .lean();
    if (sessions.length === 0) return map;

    const sessionIds = sessions.map((s) => s._id);
    const sessionIndexById = new Map(sessionIds.map((id, index) => [id.toString(), index]));
    const questions = await InterviewQuestionModel.find({ sessionId: { $in: sessionIds }, bankItemId: { $ne: null } })
      .select('sessionId bankItemId')
      .lean();

    for (const question of questions) {
      if (!question.bankItemId) continue;
      const bankItemId = question.bankItemId.toString();
      const sessionsAgo = sessionIndexById.get(question.sessionId.toString());
      if (sessionsAgo === undefined) continue;
      const penalty = Math.max(0, Math.min(1, 1 - sessionsAgo / cooldownSessions));
      const existing = map.get(bankItemId) ?? 0;
      if (penalty > existing) map.set(bankItemId, penalty);
    }
    return map;
  }

  // MATCH-5: ô "đào sâu CV" của các buổi trước theo đúng đối chiếu này đã hỏi câu mới nào (mới nhất trước; null = hỏi dự
  // án). Chỉ tính câu đã trả lời / bỏ qua: buổi bỏ dở trước câu đó thì câu vẫn coi như chưa hỏi.
  async loadClaimHistory(userId: string, fitAssessmentId: string, currentSessionId?: string): Promise<(string | null)[]> {
    const sessions = await InterviewSessionModel.find({
      userId,
      'setupData.fitAssessmentId': fitAssessmentId,
      ...(currentSessionId ? { _id: { $ne: currentSessionId } } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .select('_id')
      .lean();
    if (sessions.length === 0) return [];
    const questions = await InterviewQuestionModel.find({
      sessionId: { $in: sessions.map((s) => s._id) },
      phase: 'CV_DEEP_DIVE',
      kind: { $ne: 'FOLLOW_UP' },
      answeredAt: { $ne: null },
    })
      .sort({ answeredAt: -1 })
      .select('provenance.cvClaimKey')
      .lean();
    return questions.map((q) => q.provenance?.cvClaimKey ?? null);
  }

  async findAdjacentLevelIds(levelId?: string): Promise<string[]> {
    if (!levelId) return [];
    const level = await Level.findById(levelId).lean<ILevel>();
    if (!level) return [];
    const rank = LEVEL_RANK[level.code];
    if (rank === undefined) return [];
    const neighborCodes = Object.entries(LEVEL_RANK)
      .filter(([, r]) => Math.abs(r - rank) === 1)
      .map(([code]) => code);
    if (neighborCodes.length === 0) return [];
    const neighbors = await Level.find({ code: { $in: neighborCodes } }).select('_id').lean();
    return neighbors.map((n) => (n._id as mongoose.Types.ObjectId).toString());
  }
}
