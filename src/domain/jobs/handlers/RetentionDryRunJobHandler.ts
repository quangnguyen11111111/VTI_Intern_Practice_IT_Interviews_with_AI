// Tác dụng: Job hằng ngày (M3) chạy DataRetentionService.runRetentionBatch ở chế độ DRY-RUN: chỉ đếm số phiên
//   đã quá hạn xoá nội dung / xoá hẳn, ghi RetentionRun + log số đếm; KHÔNG xoá gì.
/*
 * ĐỌC THEO LUỒNG (tổng quan: docs/huong-dan-doc-code-theo-luong.md)
 * ← Được đăng ký ở: server.ts (scheduleRecurring "24 hours", tên RETENTION_DRY_RUN).
 * → Gọi tới: services/retention/DataRetentionService.ts runRetentionBatch({ dryRun: true }).
 * Vì sao chỉ dry-run: chính sách (docs/data-retention.md) yêu cầu duyệt Product/Legal + RETENTION_APPROVAL_ID trước
 *   khi xoá thật. Job này cho đội vận hành thấy số liệu thật mỗi ngày để duyệt; bật xoá thật là quyết định riêng.
 * Lỗi không làm sập server: ghi log retention.failed (mã lỗi), lần sau chạy lại.
 */
import { injectable } from 'tsyringe';
import { IJobHandler } from '../IJobHandler';
import { runRetentionBatch } from '../../../services/retention/DataRetentionService';
import { logger } from '../../../infrastructure/logging/logger';
import { AppError } from '../../../utils/AppError';

export const RETENTION_DRY_RUN_JOB = 'RETENTION_DRY_RUN';

@injectable()
export class RetentionDryRunJobHandler implements IJobHandler<Record<string, never>> {
  public readonly name = RETENTION_DRY_RUN_JOB;

  async handle(): Promise<void> {
    try {
      const summary = await runRetentionBatch({ dryRun: true, limit: 100 });
      logger.info('retention.dry_run', {
        contentEligible: summary.contentEligible,
        recordEligible: summary.recordEligible,
      });
    } catch (error) {
      logger.error('retention.failed', {
        reasonCode: error instanceof AppError && error.code ? error.code : 'RETENTION_UNKNOWN',
      });
    }
  }
}
