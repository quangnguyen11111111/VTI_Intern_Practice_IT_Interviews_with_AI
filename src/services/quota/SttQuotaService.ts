// Tác dụng: Hạn mức STT theo ngày (reserve +1 có điều kiện / release −1).
import { injectable } from 'tsyringe';
import SttQuota from '../../models/stt-quota.model';
import { getEnv } from '../../config/env';

export interface SttQuotaReservation {
  reserved: boolean;
  quotaDate: string;
  limit: number;
  used: number;
}

const quotaDateOf = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

// P4-21: tru han muc truoc khi goi provider; tra lai khi provider loi hoac khong nghe thay loi noi.
@injectable()
export class SttQuotaService {
  async reserve(userId: string): Promise<SttQuotaReservation> {
    const env = getEnv();
    const limit = env.DAILY_STT_QUOTA;
    const timezone = env.QUOTA_TIMEZONE;
    const quotaDate = quotaDateOf(new Date(), timezone);
    // Buoc 1: bao dam co ban ghi cua ngay (khong tang). Hai request dong thoi co the cung upsert;
    // unique index lam mot ben loi 11000 — ban ghi van ton tai nen bo qua.
    try {
      await SttQuota.updateOne(
        { userId, quotaDate },
        { $setOnInsert: { timezone, used: 0 } },
        { upsert: true }
      );
    } catch (error) {
      if ((error as { code?: number })?.code !== 11000) throw error;
    }
    // Buoc 2: tang nguyen tu khi con han muc.
    const doc = await SttQuota.findOneAndUpdate(
      { userId, quotaDate, used: { $lt: limit } },
      { $inc: { used: 1 } },
      { returnDocument: 'after' }
    ).lean();
    if (!doc) return { reserved: false, quotaDate, limit, used: limit };
    return { reserved: true, quotaDate, limit, used: doc.used };
  }

  async release(userId: string, quotaDate: string): Promise<void> {
    await SttQuota.updateOne({ userId, quotaDate, used: { $gt: 0 } }, { $inc: { used: -1 } });
  }
}
