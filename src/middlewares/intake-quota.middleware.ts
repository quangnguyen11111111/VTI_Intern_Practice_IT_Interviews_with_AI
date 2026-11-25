// Tác dụng: Quota ngày cho upload JD/CV (saga reserve/commit/release), gắn ở POST /intake/jd và
//   POST /intake/cv (routes/intake.route.ts). Trả 429 INTAKE_QUOTA_EXCEEDED khi hết lượt.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được gắn ở: routes/intake.route.ts, trước uploadMiddleware.
 * Mẫu saga hạn mức: reserve (giữ 1 lượt) → next() → response 'finish' 2xx thì commit, còn lại release;
 * 'close' trước 'finish' (client ngắt) cũng release. Cờ `finalized` đảm bảo chỉ chốt/trả đúng một lần.
 */
import {
  Request,
  Response,
  NextFunction,
} from 'express';

import {
  randomUUID,
} from 'node:crypto';

import {
  inject,
  injectable,
} from 'tsyringe';

import {
  IIntakeQuotaService,
} from '../services/interfaces/IIntakeQuotaService';

import {
  AppError,
} from '../utils/AppError';

@injectable()
export class IntakeQuotaMiddleware {
  constructor(
    @inject('IIntakeQuotaService')
    private readonly quotaService:
      IIntakeQuotaService
  ) {}

  create() {
    return async (
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> => {
      try {
        if (!req.user) {
          next(
            new AppError(
              'Yêu cầu xác thực',
              401,
              'AUTH_UNAUTHORIZED'
            )
          );
          return;
        }

        const currentUserId =
          req.user._id.toString();

        /*
         * Each intake request creates a brand-new profile,
         * so there is no stable resource id to key retries
         * off of (unlike interview generate). Mint a fresh
         * server-side key per attempt; this key only guards
         * against this request's own finish/close double-fire,
         * not cross-request retries.
         */
        const idempotencyKey =
          `intake:${currentUserId}:${randomUUID()}`;

        const quota =
          await this.quotaService.reserve(
            currentUserId,
            idempotencyKey
          );

        /*
         * Quota exhausted.
         */
        if (!quota.reserved && !quota.alreadyExists) {
          next(
            new AppError(
              'Bạn đã dùng hết lượt tải JD/CV trong hôm nay. Vui lòng thử lại vào ngày mai.',
              429,
              'INTAKE_QUOTA_EXCEEDED'
            )
          );
          return;
        }

        res.setHeader(
          'X-Intake-Quota-Limit',
          quota.limit.toString()
        );

        res.setHeader(
          'X-Intake-Quota-Used',
          quota.used.toString()
        );

        res.setHeader(
          'X-Intake-Quota-Remaining',
          quota.remaining.toString()
        );

        let responseFinished = false;
        let finalized = false;

        const commitQuota = async () => {
          if (finalized) {
            return;
          }

          finalized = true;

          try {
            await this.quotaService.commit(
              currentUserId,
              quota.quotaDate,
              idempotencyKey
            );
          } catch (error) {
            /*
             * At this point the response has already been
             * sent. Log the failure instead of throwing into
             * Express after the response lifecycle.
             */
            console.error(
              '[P1-26] Failed to commit intake quota:',
              error
            );
          }
        };

        const releaseQuota = async () => {
          if (finalized) {
            return;
          }

          finalized = true;

          try {
            await this.quotaService.release(
              currentUserId,
              quota.quotaDate,
              idempotencyKey
            );
          } catch (error) {
            console.error(
              '[P1-26] Failed to release intake quota:',
              error
            );
          }
        };

        res.once(
          'finish',
          () => {
            responseFinished = true;

            if (
              res.statusCode >= 200 &&
              res.statusCode < 300
            ) {
              void commitQuota();
            } else {
              void releaseQuota();
            }
          }
        );

        res.once(
          'close',
          () => {
            /*
             * `close` may happen after `finish`, so do not
             * release a quota that has already been finalized.
             */
            if (!responseFinished) {
              void releaseQuota();
            }
          }
        );

        next();
      } catch (error) {
        next(error);
      }
    };
  }
}
