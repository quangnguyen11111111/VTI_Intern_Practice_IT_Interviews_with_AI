// Tác dụng: `/interviews/:id/avatar/*` (người phỏng vấn ảo, CALL-1 C3): GET status, POST/DELETE session (SDP),
//   POST speak (đọc câu hiện tại), POST interrupt, POST nod (gật đầu). Gọi AvatarService; không đổi trạng thái phiên phỏng vấn.
import { inject, injectable } from 'tsyringe';
import { Request, Response } from 'express';
import { catchAsync } from '../utils/catch-async';
import { AvatarService } from '../services/avatar/AvatarService';

@injectable()
export class AvatarController {
  constructor(@inject(AvatarService) private readonly avatar: AvatarService) {}

  /** GET /api/v1/interviews/:id/avatar/status — client chon video that hay che do du phong. */
  status = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const data = await this.avatar.status(req.params.id as string);
    res.status(200).json({ success: true, data });
  });

  /** POST /api/v1/interviews/:id/avatar/session — body {sdp, type:'offer'} -> {answer}. */
  open = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const data = await this.avatar.open({
      sessionId: req.params.id as string,
      userId: req.user!._id.toString(),
      offer: { sdp: req.body.sdp, type: req.body.type },
    });
    res.status(200).json({ success: true, data });
  });

  /** DELETE /api/v1/interviews/:id/avatar/session — roi phong goi (client goi ca khi dong tab, fetch keepalive). */
  close = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const data = await this.avatar.close(req.params.id as string);
    res.status(200).json({ success: true, data });
  });

  /** POST /api/v1/interviews/:id/avatar/speak — body {questionId, language?}: doc cau DANG HOI cua phien. */
  speak = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const data = await this.avatar.speak({
      sessionId: req.params.id as string,
      questionId: req.body.questionId,
      language: req.body.language,
      part: req.body.part,
    });
    res.status(200).json({ success: true, data });
  });

  /** POST /api/v1/interviews/:id/avatar/nod — C5b: ung vien ngung mot y, nguoi phong van gat dau (loi -> nodded=false). */
  nod = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const data = await this.avatar.nod(req.params.id as string);
    res.status(200).json({ success: true, data });
  });

  /** POST /api/v1/interviews/:id/avatar/interrupt — ung vien noi chen: nguoi phong van dung noi. */
  interrupt = catchAsync(async (req: Request, res: Response): Promise<void> => {
    await this.avatar.interrupt(req.params.id as string);
    res.status(200).json({ success: true, data: { interrupted: true } });
  });
}
