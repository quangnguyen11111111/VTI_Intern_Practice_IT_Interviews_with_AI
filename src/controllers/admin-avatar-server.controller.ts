// Tác dụng: Nhận request API admin bật/tắt máy GPU L4 người phỏng vấn ảo (/admin/avatar-server) và trả JSON.
//   Logic ở services/avatar/vm/AvatarVmService.ts.
import { NextFunction, Request, Response } from 'express';
import { inject, injectable } from 'tsyringe';
import { AvatarVmActor, AvatarVmService } from '../services/avatar/vm/AvatarVmService';

const actorOf = (req: Request): AvatarVmActor => ({ actorId: req.user!._id.toString(), requestId: req.requestId });

@injectable()
export class AvatarServerAdminController {
  constructor(@inject(AvatarVmService) private readonly vm: AvatarVmService) {}

  status = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json({ success: true, data: await this.vm.status() });
    } catch (error) {
      next(error);
    }
  };

  // 202: Google bật/tắt máy chạy nền; giao diện hỏi lại GET / để biết tiến độ
  start = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(202).json({ success: true, data: { job: await this.vm.start(actorOf(req)) } });
    } catch (error) {
      next(error);
    }
  };

  stop = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(202).json({ success: true, data: { job: await this.vm.stop(actorOf(req)) } });
    } catch (error) {
      next(error);
    }
  };
}
