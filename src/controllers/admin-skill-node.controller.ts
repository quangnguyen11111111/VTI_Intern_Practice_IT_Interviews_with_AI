// Tác dụng: Nhận request API admin cây kỹ năng: xem danh sách, sửa, duyệt kỹ năng do hệ thống đề xuất.
import { Request, Response } from 'express';
import { injectable, inject } from 'tsyringe';
import { ISkillNodeService } from '../services/interfaces/ISkillNodeService';
import { catchAsync } from '../utils/catch-async';
import { ApiResponse } from '../types/response.type';

@injectable()
export class SkillNodeController {
  constructor(
    @inject('ISkillNodeService') private skillNodeService: ISkillNodeService
  ) {}

  getSkillNodes = catchAsync(async (req: Request, res: Response) => {
    const result = await this.skillNodeService.getAllSkillNodes(req.query);
    const response: ApiResponse = {
      success: true,
      message: 'Lấy danh sách SkillNode thành công',
      data: result,
    };
    res.status(200).json(response);
  });

  getSkillNodeById = catchAsync(async (req: Request, res: Response) => {
    const result = await this.skillNodeService.getSkillNodeById(req.params.id as string);
    res.status(200).json({ success: true, message: 'Lấy chi tiết SkillNode thành công', data: result });
  });

  updateSkillNode = catchAsync(async (req: Request, res: Response) => {
    const result = await this.skillNodeService.updateSkillNode(
      req.params.id as string,
      req.body,
      req.user!._id.toString(),
      req.requestId!
    );
    res.status(200).json({ success: true, message: 'Cập nhật SkillNode thành công', data: result });
  });

  approveSkillNode = catchAsync(async (req: Request, res: Response) => {
    const result = await this.skillNodeService.approveSkillNode(
      req.params.id as string,
      req.user!._id.toString(),
      req.requestId!
    );
    res.status(200).json({ success: true, message: 'Duyệt SkillNode thành công', data: result });
  });
}
