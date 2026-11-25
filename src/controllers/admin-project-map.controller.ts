// Tác dụng: Nhận request API admin xem sơ đồ luồng chức năng của dự án và trả JSON.
import { Request, Response } from 'express';
import { inject, injectable } from 'tsyringe';

import { ProjectMapService } from '../services/project-map/ProjectMapService';
import { catchAsync } from '../utils/catch-async';

@injectable()
export class ProjectMapController {
  constructor(@inject(ProjectMapService) private readonly projectMapService: ProjectMapService) {}

  getProjectMap = catchAsync(async (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: 'Lấy sơ đồ luồng chức năng thành công',
      data: this.projectMapService.getMap()
    });
  });
}
