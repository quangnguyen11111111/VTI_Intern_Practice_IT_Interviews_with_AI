// Tác dụng: Tạo/xem FitAssessment, acknowledge, compare, confirmations, tailored CV (GET/PUT, list),
//   rewrite suggestions (từng dòng, và "Gợi ý sửa tất cả" MATCH-2).
import { Request, Response } from 'express';
import { injectable, inject } from 'tsyringe';
import { FitAssessmentService } from '../services/fit/FitAssessmentService';
import { CvTailoringService } from '../services/fit/CvTailoringService';
import { TailoredCvService } from '../services/fit/TailoredCvService';
import { RewriteAllService } from '../services/fit/RewriteAllService';
import { IFitAssessmentRepository } from '../repositories/interfaces/IFitAssessmentRepository';
import { AppError } from '../utils/AppError';
import { catchAsync } from '../utils/catch-async';

@injectable()
export class FitController {
  constructor(
    @inject(FitAssessmentService) private readonly fitAssessmentService: FitAssessmentService,
    @inject(CvTailoringService) private readonly cvTailoringService: CvTailoringService,
    @inject('IFitAssessmentRepository') private readonly fitAssessmentRepository: IFitAssessmentRepository,
    @inject(TailoredCvService) private readonly tailoredCvService: TailoredCvService,
    @inject(RewriteAllService) private readonly rewriteAllService: RewriteAllService
  ) {}

  create = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const { candidateProfileId, jobProfileId } = req.body;
    const assessment = await this.fitAssessmentService.assess(userId, candidateProfileId, jobProfileId);
    // Re-fetch through findOwned so the response carries populated skill names
    // (the service may return a raw cached doc on a cache hit).
    const populated = await this.fitAssessmentRepository.findOwned((assessment._id as { toString(): string }).toString(), userId);
    res.status(201).json({ success: true, message: 'Đánh giá độ phù hợp thành công', data: populated ?? assessment });
  });

  getById = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const assessment = await this.fitAssessmentRepository.findOwned(req.params.id as string, userId);
    if (!assessment) throw new AppError('Không tìm thấy đánh giá độ phù hợp', 404, 'FIT_ASSESSMENT_NOT_FOUND');
    res.status(200).json({ success: true, message: 'Chi tiết đánh giá độ phù hợp', data: assessment });
  });

  acknowledge = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    await this.fitAssessmentService.acknowledge(req.params.id as string, userId);
    const populated = await this.fitAssessmentRepository.findOwned(req.params.id as string, userId);
    res.status(200).json({ success: true, message: 'Đã xác nhận đọc báo cáo độ phù hợp', data: populated });
  });

  confirmRequirement = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const { requirementId, answer } = req.body;
    const assessment = await this.cvTailoringService.confirm(userId, req.params.id as string, requirementId, answer);
    res.status(200).json({ success: true, message: 'Đã ghi nhận xác nhận', data: assessment });
  });

  suggestRewrite = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const suggestion = await this.cvTailoringService.suggestRewrite(userId, req.params.id as string, req.body);
    res.status(200).json({ success: true, message: 'Gợi ý chỉnh sửa CV', data: suggestion });
  });

  suggestRewriteAll = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const result = await this.rewriteAllService.suggestAll(userId, req.params.id as string, req.body?.items);
    res.status(200).json({ success: true, message: 'Gợi ý sửa tất cả', data: result });
  });

  getTailoredCv = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const view = await this.tailoredCvService.get(userId, req.params.id as string);
    res.status(200).json({ success: true, message: 'CV theo JD', data: view });
  });

  saveTailoredCv = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const view = await this.tailoredCvService.save(userId, req.params.id as string, req.body);
    res.status(200).json({ success: true, message: 'Đã lưu CV theo JD', data: view });
  });

  listTailoredCvs = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const items = await this.tailoredCvService.list(userId);
    res.status(200).json({ success: true, message: 'Danh sách CV theo JD', data: items });
  });

  compare = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user!._id.toString();
    const comparison = await this.cvTailoringService.compare(userId, req.params.id as string);
    res.status(200).json({ success: true, message: 'So sánh với lần đánh giá trước', data: comparison });
  });
}
