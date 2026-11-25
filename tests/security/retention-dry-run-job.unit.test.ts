// Tác dụng: Kiểm thử job retention hằng ngày (M3): luôn gọi runRetentionBatch ở chế độ dry-run (không xoá),
//   ghi log số đếm; lỗi chỉ ghi mã lỗi, không ném ra ngoài làm hỏng hàng đợi job.
import 'reflect-metadata';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const runRetentionBatch = vi.hoisted(() => vi.fn());
const loggerMock = vi.hoisted(() => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }));
vi.mock('../../src/services/retention/DataRetentionService', () => ({ runRetentionBatch }));
vi.mock('../../src/infrastructure/logging/logger', () => ({ logger: loggerMock }));

import { RetentionDryRunJobHandler, RETENTION_DRY_RUN_JOB } from '../../src/domain/jobs/handlers/RetentionDryRunJobHandler';
import { AppError } from '../../src/utils/AppError';

beforeEach(() => vi.clearAllMocks());

describe('RetentionDryRunJobHandler (M3)', () => {
  it('chỉ chạy dry-run và ghi số đếm', async () => {
    runRetentionBatch.mockResolvedValue({ dryRun: true, contentEligible: 3, recordEligible: 1, contentPurged: 0, recordsPurged: 0 });
    const handler = new RetentionDryRunJobHandler();
    expect(handler.name).toBe(RETENTION_DRY_RUN_JOB);
    await handler.handle();
    expect(runRetentionBatch).toHaveBeenCalledWith({ dryRun: true, limit: 100 });
    expect(loggerMock.info).toHaveBeenCalledWith('retention.dry_run', { contentEligible: 3, recordEligible: 1 });
  });

  it('lỗi → log mã lỗi, không ném', async () => {
    runRetentionBatch.mockRejectedValue(new AppError('x', 503, 'RETENTION_BATCH_FAILED'));
    await expect(new RetentionDryRunJobHandler().handle()).resolves.toBeUndefined();
    expect(loggerMock.error).toHaveBeenCalledWith('retention.failed', { reasonCode: 'RETENTION_BATCH_FAILED' });
  });
});
