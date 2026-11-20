// Tác dụng: Hạn mức tải JD/CV mỗi ngày: giữ chỗ → xác nhận → hoàn lại.
import {
  injectable,
  inject,
} from 'tsyringe';

import {
  IIntakeQuotaRepository,
} from '../../repositories/interfaces/IIntakeQuotaRepository';

import {
  IIntakeQuotaService,
  IntakeQuotaResult,
} from '../interfaces/IIntakeQuotaService';

import { getEnv } from '../../config/env';

@injectable()
export class IntakeQuotaService
  implements IIntakeQuotaService
{
  constructor(
    @inject('IIntakeQuotaRepository')
    private readonly quotaRepository:
      IIntakeQuotaRepository
  ) {}

  async reserve(
    userId: string,
    idempotencyKey: string
  ): Promise<IntakeQuotaResult> {
    const env = getEnv();

    const limit =
      env.DAILY_INTAKE_QUOTA;

    const timezone =
      env.QUOTA_TIMEZONE;

    const quotaDate =
      this.getQuotaDate(
        new Date(),
        timezone
      );

    const result =
      await this.quotaRepository.reserve(
        userId,
        quotaDate,
        timezone,
        limit,
        idempotencyKey
      );

    return {
      ...result,
      quotaDate,
      remaining: Math.max(
        limit - result.used,
        0
      ),
    };
  }

  async commit(
    userId: string,
    quotaDate: string,
    idempotencyKey: string
  ): Promise<boolean> {
    const result =
      await this.quotaRepository.commit(
        userId,
        quotaDate,
        idempotencyKey
      );

    return (
      result.committed ||
      result.alreadyCommitted
    );
  }

  async release(
    userId: string,
    quotaDate: string,
    idempotencyKey: string
  ): Promise<boolean> {
    return this.quotaRepository.release(
      userId,
      quotaDate,
      idempotencyKey
    );
  }

  private getQuotaDate(
    date: Date,
    timeZone: string
  ): string {
    const formatter =
      new Intl.DateTimeFormat(
        'en-CA',
        {
          timeZone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }
      );

    return formatter.format(date);
  }
}
