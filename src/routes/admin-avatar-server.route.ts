// Tác dụng: Khai báo API admin bật/tắt máy GPU L4 người phỏng vấn ảo (/api/v1/admin/avatar-server, AVATAR-1). Các
//   endpoint: GET / (trạng thái) · POST /start · POST /stop
import { Router } from 'express';
import { container } from '../config/di';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { RateLimitMiddleware } from '../middlewares/rate-limit.middleware';
import { AvatarServerAdminController } from '../controllers/admin-avatar-server.controller';
import { adminAvatarServerSchema } from '../validators/admin.validator';

const router = Router();
const controller = container.resolve(AvatarServerAdminController);
const rateLimitMiddleware = container.resolve(RateLimitMiddleware);

// Mỗi lần bật là máy GPU tính tiền theo giờ: chặn bấm liên tục (10 thao tác / 10 phút / admin)
const avatarVmActionRateLimit = rateLimitMiddleware.create({
  keyPrefix: 'admin:avatar-vm',
  limit: 10,
  windowMs: 10 * 60_000,
  keyGenerator: (req) => (req.user ? req.user._id.toString() : req.ip || 'unknown'),
});

router.use(authenticate, requireAdmin);

router.get('/', validate(adminAvatarServerSchema), controller.status);
router.post('/start', avatarVmActionRateLimit, validate(adminAvatarServerSchema), controller.start);
router.post('/stop', avatarVmActionRateLimit, validate(adminAvatarServerSchema), controller.stop);

export default router;
