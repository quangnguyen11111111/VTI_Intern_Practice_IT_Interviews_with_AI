// Tác dụng: Kiểm duyệt nháp theo 5 tiêu chí (SCOPE, SKILL_ALIGNMENT, CLARITY, KEY_POINTS_WEIGHT,
//   DUPLICATE).
import { injectable, inject } from 'tsyringe';
import {
  IQuestionReviewService,
  IQuestionReviewReport,
  IReviewFinding,
  ReviewRecommendation,
} from '../interfaces/IQuestionReviewService';
import { IQuestionBankItemRepository } from '../../repositories/interfaces/IQuestionBankItemRepository';
import { IRoleRepository } from '../../repositories/interfaces/IRoleRepository';
import { ILevelRepository } from '../../repositories/interfaces/ILevelRepository';
import { IAiProvider } from '../../domain/interview/types';
import { AppError } from '../../utils/AppError';
import { IQuestionBankItem } from '../../models/question-bank-item.model';
import { reviewQuestionWithAi } from '../ai/question-review-prompt';

const KEY_POINT_WEIGHT_EPSILON = 0.05;
const DUPLICATE_PREFIX_LENGTH = 40;

// P2-13: QuestionReviewService — kiem duyet ban nhap theo 5 tieu chi co dinh (SCOPE, SKILL_ALIGNMENT,
// CLARITY, KEY_POINTS_WEIGHT, DUPLICATE), chay offline khi admin bam nut. SCOPE/CLARITY dung AI lam
// goi y (advisory, co the null neu provider khong kha dung); 3 tieu chi con lai la rule-based xac dinh,
// khong phu thuoc AI, de luon co ket qua ngay ca khi AI down.
@injectable()
export class QuestionReviewService implements IQuestionReviewService {
  constructor(
    @inject('IQuestionBankItemRepository') private readonly questionBankItemRepository: IQuestionBankItemRepository,
    @inject('IRoleRepository') private readonly roleRepository: IRoleRepository,
    @inject('ILevelRepository') private readonly levelRepository: ILevelRepository,
    @inject('IAiProvider') private readonly aiProvider: IAiProvider
  ) {}

  async reviewDraft(questionId: string): Promise<IQuestionReviewReport> {
    const question = await this.questionBankItemRepository.findById(questionId);
    if (!question) {
      throw new AppError('Câu hỏi không tồn tại', 404, 'QUESTION_BANK_ITEM_NOT_FOUND');
    }

    const [role, level, duplicate] = await Promise.all([
      this.roleRepository.findById(question.roleIds[0]?.toString() ?? ''),
      this.levelRepository.findById(question.levelIds[0]?.toString() ?? ''),
      this.findDuplicate(question),
    ]);

    const aiVerdict = await reviewQuestionWithAi(this.aiProvider, {
      roleName: (role as any)?.name ?? 'N/A',
      levelName: (level as any)?.name ?? 'N/A',
      content: question.content,
      modelAnswer: question.modelAnswer,
    });

    const findings: IReviewFinding[] = [
      this.scopeFinding(question, aiVerdict),
      this.skillAlignmentFinding(question),
      this.clarityFinding(question, aiVerdict),
      this.keyPointsWeightFinding(question),
      this.duplicateFinding(duplicate),
    ];

    const recommendation = this.recommend(findings);

    return {
      questionId,
      generatedAt: new Date(),
      aiAssisted: aiVerdict !== null,
      findings,
      recommendation,
      disclaimer: 'Kết quả review là gợi ý tự động, admin vẫn cần xem xét trước khi duyệt câu hỏi.',
    };
  }

  private scopeFinding(question: IQuestionBankItem, aiVerdict: Awaited<ReturnType<typeof reviewQuestionWithAi>>): IReviewFinding {
    const passed = aiVerdict ? aiVerdict.inScope : question.content.en.trim().length >= 15 && !!question.type;
    return {
      criterion: 'SCOPE',
      label: 'Câu hỏi đúng phạm vi kỹ thuật cho role/level',
      passed,
      severity: passed ? 'INFO' : 'BLOCKER',
      message: aiVerdict?.scopeReason ?? (passed ? 'Nội dung hợp lệ.' : 'Nội dung quá ngắn hoặc thiếu type để xác định phạm vi.'),
    };
  }

  private skillAlignmentFinding(question: IQuestionBankItem): IReviewFinding {
    const points = question.expectedKeyPoints ?? [];
    const linked = points.filter((p) => !!p.skillId).length;
    const passed = (question.skillIds?.length ?? 0) > 0 && (points.length === 0 || linked >= Math.ceil(points.length / 2));
    return {
      criterion: 'SKILL_ALIGNMENT',
      label: 'Gán skillIds và expectedKeyPoints bám theo taxonomy',
      passed,
      severity: passed ? 'INFO' : 'WARNING',
      message: passed
        ? 'Câu hỏi có bám skill taxonomy.'
        : 'Thiếu skillIds hoặc phần lớn expectedKeyPoints chưa gán skillId.',
    };
  }

  private clarityFinding(question: IQuestionBankItem, aiVerdict: Awaited<ReturnType<typeof reviewQuestionWithAi>>): IReviewFinding {
    const passed = aiVerdict
      ? aiVerdict.isClear && aiVerdict.isAnswerable
      : question.content.en.trim().length >= 15 && question.modelAnswer.en.trim().length >= 30;
    return {
      criterion: 'CLARITY',
      label: 'Câu hỏi rõ ràng và modelAnswer thực sự trả lời được câu hỏi',
      passed,
      severity: passed ? 'INFO' : 'WARNING',
      message: aiVerdict?.clarityReason ?? (passed ? 'Nội dung rõ ràng.' : 'Câu hỏi hoặc modelAnswer có thể chưa đủ rõ ràng.'),
    };
  }

  private keyPointsWeightFinding(question: IQuestionBankItem): IReviewFinding {
    const points = question.expectedKeyPoints ?? [];
    const weightSum = points.reduce((sum, p) => sum + (p.weight ?? 0), 0);
    const hasRequired = points.some((p) => p.required);
    const passed = points.length >= 2 && hasRequired && Math.abs(weightSum - 1) <= KEY_POINT_WEIGHT_EPSILON;
    return {
      criterion: 'KEY_POINTS_WEIGHT',
      label: 'expectedKeyPoints đủ số lượng, có điểm bắt buộc và tổng weight ≈ 1.0',
      passed,
      severity: passed ? 'INFO' : 'BLOCKER',
      message: passed
        ? 'expectedKeyPoints hợp lệ.'
        : `Cần ≥2 key point, ít nhất 1 required, tổng weight ≈1.0 (hiện ${weightSum.toFixed(2)}).`,
    };
  }

  private duplicateFinding(duplicate: IQuestionBankItem | null): IReviewFinding {
    const passed = !duplicate;
    return {
      criterion: 'DUPLICATE',
      label: 'Không trùng lặp với câu hỏi đã có trong bank',
      passed,
      severity: passed ? 'INFO' : 'WARNING',
      message: passed
        ? 'Không phát hiện trùng lặp.'
        : `Có thể trùng với câu hỏi mã ${duplicate?.code ?? 'khác'} đã tồn tại.`,
    };
  }

  private async findDuplicate(question: IQuestionBankItem): Promise<IQuestionBankItem | null> {
    const prefix = question.content.en.trim().slice(0, DUPLICATE_PREFIX_LENGTH);
    if (prefix.length < 10) return null;
    const candidates = await this.questionBankItemRepository.find({
      _id: { $ne: question._id },
      roleIds: { $in: question.roleIds },
      levelIds: { $in: question.levelIds },
      'content.en': { $regex: `^${this.escapeRegex(prefix)}`, $options: 'i' },
    });
    return candidates[0] ?? null;
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private recommend(findings: IReviewFinding[]): ReviewRecommendation {
    const hasBlocker = findings.some((f) => !f.passed && f.severity === 'BLOCKER');
    const hasWarning = findings.some((f) => !f.passed && f.severity === 'WARNING');
    if (hasBlocker) return 'REJECT_SUGGESTED';
    if (hasWarning) return 'NEEDS_CHANGES';
    return 'APPROVE_SUGGESTED';
  }
}
