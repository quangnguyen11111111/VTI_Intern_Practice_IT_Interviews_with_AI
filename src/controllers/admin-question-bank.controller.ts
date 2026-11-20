// Tác dụng: Nhận request API admin ngân hàng câu hỏi: thêm/sửa/duyệt câu hỏi, nhờ AI soạn nháp và rà
//   soát.
import { Request, Response } from 'express';
import { injectable, inject } from 'tsyringe';
import { IQuestionBankAdminService } from '../services/interfaces/IQuestionBankAdminService';
import { IQuestionAuthoringService } from '../services/interfaces/IQuestionAuthoringService';
import { IQuestionReviewService } from '../services/interfaces/IQuestionReviewService';
import { catchAsync } from '../utils/catch-async';

@injectable()
export class QuestionBankController {
  constructor(
    @inject('IQuestionBankAdminService') private readonly questionBankAdminService: IQuestionBankAdminService,
    @inject('IQuestionAuthoringService') private readonly questionAuthoringService: IQuestionAuthoringService,
    @inject('IQuestionReviewService') private readonly questionReviewService: IQuestionReviewService
  ) {}

  list = catchAsync(async (req: Request, res: Response) => {
    const result = await this.questionBankAdminService.list(req.query as any);
    res.status(200).json({ success: true, message: 'Lấy danh sách câu hỏi thành công', data: result });
  });

  getById = catchAsync(async (req: Request, res: Response) => {
    const result = await this.questionBankAdminService.getById(req.params.id as string);
    res.status(200).json({ success: true, message: 'Lấy chi tiết câu hỏi thành công', data: result });
  });

  create = catchAsync(async (req: Request, res: Response) => {
    const result = await this.questionBankAdminService.create(req.body, req.user!._id.toString(), req.requestId!);
    res.status(201).json({ success: true, message: 'Đã tạo câu hỏi (DRAFT)', data: result });
  });

  update = catchAsync(async (req: Request, res: Response) => {
    const result = await this.questionBankAdminService.update(
      req.params.id as string,
      req.body,
      req.user!._id.toString(),
      req.requestId!
    );
    res.status(200).json({ success: true, message: 'Đã cập nhật câu hỏi', data: result });
  });

  aiDraft = catchAsync(async (req: Request, res: Response) => {
    const { roleCode, levelCode, skillCodes, count } = req.body as {
      roleCode: string;
      levelCode: string;
      skillCodes: string[];
      count: number;
    };
    const result = await this.questionAuthoringService.draftWithAI({
      roleCode,
      levelCode,
      skillCodes,
      count,
      actorId: req.user!._id.toString(),
      requestId: req.requestId!,
    });
    res.status(201).json({ success: true, message: `Đã soạn ${result.length} câu hỏi DRAFT bằng AI`, data: result });
  });

  review = catchAsync(async (req: Request, res: Response) => {
    const result = await this.questionReviewService.reviewDraft(req.params.id as string);
    res.status(200).json({ success: true, message: 'Đã chạy kiểm duyệt gợi ý bằng AI', data: result });
  });

  publish = catchAsync(async (req: Request, res: Response) => {
    const result = await this.questionBankAdminService.publish(req.params.id as string, req.user!._id.toString(), req.requestId!);
    res.status(200).json({ success: true, message: 'Đã publish câu hỏi', data: result });
  });

  retire = catchAsync(async (req: Request, res: Response) => {
    const result = await this.questionBankAdminService.retire(req.params.id as string, req.user!._id.toString(), req.requestId!);
    res.status(200).json({ success: true, message: 'Đã retire câu hỏi', data: result });
  });
}
