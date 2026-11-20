// Tác dụng: Nhận request API admin quản lý blueprint phỏng vấn (xem, tạo, sửa) và gọi
//   InterviewBlueprintService.
import { Request, Response } from 'express';
import { injectable, inject } from 'tsyringe';
import { IInterviewBlueprintService } from '../services/interfaces/IInterviewBlueprintService';
import { catchAsync } from '../utils/catch-async';
import { ApiResponse } from '../types/response.type';

@injectable()
export class InterviewBlueprintController {
  constructor(
    @inject('IInterviewBlueprintService') private blueprintService: IInterviewBlueprintService
  ) {}

  getBlueprints = catchAsync(async (req: Request, res: Response) => {
    const result = await this.blueprintService.getAllBlueprints(req.query);
    const response: ApiResponse = { success: true, message: 'Lấy danh sách Blueprint thành công', data: result };
    res.status(200).json(response);
  });

  getBlueprintById = catchAsync(async (req: Request, res: Response) => {
    const result = await this.blueprintService.getBlueprintById(req.params.id as string);
    res.status(200).json({ success: true, message: 'Lấy chi tiết Blueprint thành công', data: result });
  });

  createBlueprint = catchAsync(async (req: Request, res: Response) => {
    const result = await this.blueprintService.createBlueprint(req.body, req.user!._id.toString(), req.requestId!);
    res.status(201).json({ success: true, message: 'Tạo Blueprint thành công', data: result });
  });

  updateBlueprint = catchAsync(async (req: Request, res: Response) => {
    const result = await this.blueprintService.updateBlueprint(
      req.params.id as string,
      req.body,
      req.user!._id.toString(),
      req.requestId!
    );
    res.status(200).json({ success: true, message: 'Cập nhật Blueprint thành công', data: result });
  });

  publishBlueprint = catchAsync(async (req: Request, res: Response) => {
    const result = await this.blueprintService.publishBlueprint(req.params.id as string, req.user!._id.toString(), req.requestId!);
    res.status(200).json({ success: true, message: 'Đã publish Blueprint', data: result });
  });

  archiveBlueprint = catchAsync(async (req: Request, res: Response) => {
    const result = await this.blueprintService.archiveBlueprint(req.params.id as string, req.user!._id.toString(), req.requestId!);
    res.status(200).json({ success: true, message: 'Đã lưu trữ Blueprint', data: result });
  });
}
