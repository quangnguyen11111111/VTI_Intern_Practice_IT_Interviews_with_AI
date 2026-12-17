// Tác dụng: "✨ Gợi ý sửa tất cả" (MATCH-2 bước 4): một lần gọi AI viết lại câu CV cho mọi yêu cầu còn sửa được,
//   dựa trên gạch đầu dòng thật của bản nháp; RewriteGuard kiểm từng câu, câu không đạt giữ câu mẫu 0 token.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md mục 3.6)
 * ← POST /fit-assessments/:id/rewrite-suggestions/all (routes/fit.route.ts, có hạn mức intake: AI lỗi → 503, lượt được trả).
 * 1. Lấy bản nháp hiện tại + danh sách câu có thể chèn (TailoredCvService.get), chọn mục SURFACE / RENAME / QUANTIFY có
 *    chỗ đặt (`target`), lọc theo `items` client gửi (câu gợi ý chính của các dòng chưa áp dụng), tối đa MAX_BATCH_ITEMS, lợi điểm cao trước.
 * 2. Mỗi mục gửi AI: yêu cầu JD, gạch đầu dòng của mục kinh nghiệm / dự án đích (bỏ câu còn [...] và câu đề xuất chưa Giữ), kỹ năng được phép nêu.
 * 3. AI trả `basedOn` (câu được viết lại) hoặc null (câu mới). RewriteGuard đối chiếu với đúng câu gốc đó + tiêu đề mục.
 * 4. Câu đạt lưu vào `rewriteSuggestions` (mode AI, `replaces` = câu gốc) → buildInserts dùng làm câu "Áp dụng";
 *    client đưa vào CV dưới dạng câu đề xuất chờ Giữ / Bỏ. Điểm KHÔNG đổi ở đây, chỉ đổi khi bản nháp đổi.
 */
import { injectable, inject } from 'tsyringe';
import { IAiProvider } from '../../domain/interview/types';
import { IFitAssessmentRepository } from '../../repositories/interfaces/IFitAssessmentRepository';
import { IFitAssessment, IRewriteSuggestion } from '../../models/fit-assessment.model';
import { AppError } from '../../utils/AppError';
import { SkillNormalizer } from '../taxonomy/SkillNormalizer';
import {
  CvRewriteBatchItem,
  MAX_BATCH_BULLETS,
  MAX_BATCH_ITEMS,
  rewriteCvBatchWithAi,
} from '../ai/cv-rewrite-batch-prompt';
import { RewriteActionType } from '../ai/cv-rewrite-prompt';
import { FitAssessmentService } from './FitAssessmentService';
import { REWRITABLE_ACTIONS } from './GapClassifier';
import { auditRewrite, extractPlaceholders } from './RewriteGuard';
import { hasUnfilledPlaceholder, TailoredCvInsert, TailoredCvService, TailoredCvView } from './TailoredCvService';

export interface RewriteAllSummary {
  /** Số yêu cầu gửi cho AI. */
  requested: number;
  /** Số yêu cầu có câu AI qua được RewriteGuard. */
  ai: number;
  /** Số yêu cầu giữ câu mẫu (AI không trả, sai khuôn hoặc bị RewriteGuard loại). */
  template: number;
  /** Số câu AI bị RewriteGuard loại. */
  rejected: number;
  /** Các câu gợi ý (`requirementId:actionType`) vừa có câu AI mới; client chỉ đưa các câu này vào CV. */
  aiKeys: string[];
}

export interface RewriteAllResult {
  view: TailoredCvView;
  summary: RewriteAllSummary;
}

const keyOf = (s: { requirementId: string; actionType: string }) => `${s.requirementId}:${s.actionType}`;

interface Candidate {
  insert: TailoredCvInsert;
  item: CvRewriteBatchItem;
  bullets: string[];
  sectionTitle: string;
  allowedSkillIds: Set<string>;
  allowedSkills: string[];
  rename: { from: string; to: string } | null;
}

@injectable()
export class RewriteAllService {
  constructor(
    @inject(FitAssessmentService) private readonly fitAssessmentService: FitAssessmentService,
    @inject(TailoredCvService) private readonly tailoredCvService: TailoredCvService,
    @inject('IFitAssessmentRepository') private readonly fitAssessmentRepository: IFitAssessmentRepository,
    @inject('IAiProvider') private readonly aiProvider: IAiProvider,
    @inject(SkillNormalizer) private readonly skillNormalizer: SkillNormalizer
  ) {}

  async suggestAll(
    userId: string,
    id: string,
    only?: Array<{ requirementId: string; actionType: string }>
  ): Promise<RewriteAllResult> {
    const assessment = await this.fitAssessmentRepository.findOne({ _id: id, userId });
    if (!assessment) throw new AppError('Không tìm thấy đánh giá độ phù hợp', 404, 'FIT_ASSESSMENT_NOT_FOUND');
    const view = await this.tailoredCvService.get(userId, id);

    const wanted = only ? new Set(only.map(keyOf)) : null;
    const picked = view.inserts
      .filter((i) => REWRITABLE_ACTIONS.has(i.actionType) && i.target !== null)
      .filter((i) => !wanted || wanted.has(keyOf(i)))
      .sort((a, b) => b.estimatedGain - a.estimatedGain)
      .slice(0, MAX_BATCH_ITEMS);
    if (picked.length === 0) {
      throw new AppError('Không còn yêu cầu nào để gợi ý sửa', 409, 'REWRITE_NOTHING_TO_DO');
    }

    const candidates = await this.buildCandidates(assessment, userId, view, picked);
    const ai = await rewriteCvBatchWithAi(
      this.aiProvider,
      candidates.map((c) => c.item)
    );
    // Không có câu nào từ AI (provider lỗi / sai khuôn): báo lỗi để middleware trả lượt; mỗi dòng vẫn còn câu mẫu.
    if (!ai) throw new AppError('AI tạm thời không viết được gợi ý, hãy thử lại sau', 503, 'AI_REWRITE_UNAVAILABLE');

    const entries: IRewriteSuggestion[] = [];
    const usedBullets = new Set<string>();
    let rejected = 0;
    for (const candidate of candidates) {
      const answer = ai.suggestions.find((s) => s.id === candidate.item.id);
      if (!answer) continue;
      const based = answer.basedOn !== null ? candidate.bullets[answer.basedOn] ?? null : null;
      const targetKey = based ? `${candidate.insert.target!.kind}:${candidate.insert.target!.index}:${based}` : null;
      // Câu gốc làm căn cứ: đúng câu được viết lại (giống luồng từng dòng), câu mới thì cả mục.
      const source = based ?? candidate.bullets.join(' ');
      const reason =
        targetKey && usedBullets.has(targetKey)
          ? 'DUPLICATE_TARGET'
          : auditRewrite({
              suggested: answer.suggested,
              backingText: `${source} ${candidate.sectionTitle} ${candidate.allowedSkills.join(' ')}`,
              original: based ?? '',
              skillIdsInSuggestion: await this.skillNormalizer.findAllExact(answer.suggested),
              allowedSkillIds: candidate.allowedSkillIds,
              originalSkillIds: based ? await this.skillNormalizer.findAllExact(based) : undefined,
              rename: candidate.rename,
            });
      if (reason) {
        rejected += 1;
        continue;
      }
      if (targetKey) usedBullets.add(targetKey);
      entries.push({
        requirementId: candidate.insert.requirementId,
        actionType: candidate.insert.actionType as RewriteActionType,
        mode: 'AI',
        items: [
          {
            original: based ?? '',
            suggested: answer.suggested,
            rationale: answer.rationale,
            placeholders: extractPlaceholders(answer.suggested),
            replaces: based,
          },
        ],
        rejectedCount: 0,
        createdAt: new Date(),
      });
    }

    if (entries.length > 0) {
      const replaced = new Set(entries.map(keyOf));
      const rewriteSuggestions = [
        ...(assessment.rewriteSuggestions ?? []).filter((s) => !replaced.has(keyOf(s))),
        ...entries,
      ];
      await this.fitAssessmentRepository.update(id, { rewriteSuggestions } as any);
    }

    return {
      view: await this.tailoredCvService.get(userId, id),
      summary: {
        requested: candidates.length,
        ai: entries.length,
        template: candidates.length - entries.length,
        rejected,
        aiKeys: entries.map(keyOf),
      },
    };
  }

  private async buildCandidates(
    assessment: IFitAssessment,
    userId: string,
    view: TailoredCvView,
    picked: TailoredCvInsert[]
  ): Promise<Candidate[]> {
    const { cv, policy, jd } = await this.fitAssessmentService.loadInputs(
      userId,
      assessment.candidateProfileId.toString(),
      assessment.jobProfileId.toString()
    );
    const { idToNode } = await this.fitAssessmentService.buildContext(cv, jd, policy);
    const nameOf = (skillId: unknown) => (skillId ? idToNode.get(String(skillId))?.name.vi ?? null : null);
    const cvSkillIds = cv.skills.map((s) => s.skillId.toString());

    // Câu đề xuất chưa Giữ không làm căn cứ cho câu khác (MATCH-6). Câu gốc nó đã thay cũng không gửi lại, để AI khỏi viết
    // lại cùng một câu hai lần.
    const pendingTexts = new Set((view.draft.pending ?? []).map((p) => p.text.trim()));
    const candidates: Candidate[] = [];
    for (const [index, insert] of picked.entries()) {
      const action = (assessment.gapActions ?? []).find(
        (g) => g.requirementId === insert.requirementId && g.type === insert.actionType
      );
      const target = insert.target!;
      const entry = (target.kind === 'PROJECT' ? view.draft.projects : view.draft.experiences)[target.index];
      const bullets = (entry?.bullets ?? [])
        .map((b) => b.trim())
        .filter((b) => b && !hasUnfilledPlaceholder(b) && !pendingTexts.has(b))
        .slice(0, MAX_BATCH_BULLETS);
      const sectionTitle = [entry?.title, entry?.subtitle].filter(Boolean).join(' — ');

      // Công nghệ được phép nêu: kỹ năng CV có, kỹ năng của yêu cầu (trừ QUANTIFY), và tên có trong chính mục đó.
      const allowedSkillIds = new Set(cvSkillIds);
      if (action?.targetSkillId && insert.actionType !== 'QUANTIFY') allowedSkillIds.add(String(action.targetSkillId));
      const entryText = [sectionTitle, ...(entry?.technologies ?? []), ...bullets].join(' ');
      for (const skillId of await this.skillNormalizer.findAllExact(entryText)) allowedSkillIds.add(skillId);
      const allowedSkills = [...allowedSkillIds].map(nameOf).filter((n): n is string => Boolean(n));

      candidates.push({
        insert,
        bullets,
        sectionTitle,
        allowedSkillIds,
        allowedSkills,
        rename:
          insert.actionType === 'RENAME' && action?.matchedSkillId && action.targetSkillId
            ? { from: String(action.matchedSkillId), to: String(action.targetSkillId) }
            : null,
        item: {
          id: `r${index + 1}`,
          action: insert.actionType as RewriteActionType,
          requirement: insert.requirementLabel,
          targetSkill: nameOf(action?.targetSkillId),
          matchedSkill: nameOf(action?.matchedSkillId),
          sectionTitle: sectionTitle || null,
          bullets,
          allowedSkills,
        },
      });
    }
    return candidates;
  }
}
