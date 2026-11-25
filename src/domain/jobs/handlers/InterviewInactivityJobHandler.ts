// Tác dụng: Job mỗi giờ (M2) đóng các phiên phỏng vấn bỏ dở: PENDING / IN_PROGRESS không hoạt động quá
//   INTERVIEW_INACTIVITY_HOURS (mặc định 24) → ABANDONED (abandonReason INACTIVE). Chỉ log số phiên đã đóng.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được đăng ký ở: server.ts (scheduleRecurring "1 hour", tên INTERVIEW_INACTIVITY_SWEEP).
 * → Gọi tới: services/interview/InterviewAbandonmentService.ts expireInactive (CAS từng phiên theo version).
 * Vì sao cần: trước M2 phiên dở tồn tại mãi ở trạng thái IN_PROGRESS → lịch sử đầy phiên dở, không bao giờ tới mốc retention.
 * Lỗi không làm sập server: ghi log interview.inactivity_sweep_failed, giờ sau chạy lại.
 */
import { injectable } from 'tsyringe';
import { IJobHandler } from '../IJobHandler';
import { InterviewAbandonmentService } from '../../../services/interview/InterviewAbandonmentService';
import { getEnv } from '../../../config/env';
import { logger } from '../../../infrastructure/logging/logger';
import { AppError } from '../../../utils/AppError';

export const INTERVIEW_INACTIVITY_SWEEP_JOB = 'INTERVIEW_INACTIVITY_SWEEP';

@injectable()
export class InterviewInactivityJobHandler implements IJobHandler<Record<string, never>> {
  public readonly name = INTERVIEW_INACTIVITY_SWEEP_JOB;

  constructor(private readonly abandonment: InterviewAbandonmentService = new InterviewAbandonmentService()) {}

  async handle(): Promise<void> {
    try {
      const expired = await this.abandonment.expireInactive(getEnv().INTERVIEW_INACTIVITY_HOURS);
      logger.info('interview.inactivity_sweep', { expired });
    } catch (error) {
      logger.error('interview.inactivity_sweep_failed', {
        reasonCode: error instanceof AppError && error.code ? error.code : 'INACTIVITY_SWEEP_UNKNOWN',
      });
    }
  }
}
