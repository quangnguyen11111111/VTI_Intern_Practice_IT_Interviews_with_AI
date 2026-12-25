// Tác dụng: Bảng hạn mức chuyển giọng nói thành chữ mỗi ngày của từng người dùng.
import mongoose, { Document, Schema } from 'mongoose';

// P4-21: han muc chuyen giong noi thanh chu theo ngay. Moi request ngan va dong bo nen chi can
// dem nguyen tu (reserve = +1 co dieu kien, release = -1); khong can saga reserve/commit nhu intake.
export interface ISttQuota extends Document {
  // DATA-1 (23/12/2026): ObjectId tham chieu users (truoc day luu String).
  userId: mongoose.Types.ObjectId;
  quotaDate: string;
  timezone: string;
  used: number;
  createdAt: Date;
  updatedAt: Date;
}

const sttQuotaSchema = new Schema<ISttQuota>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    quotaDate: { type: String, required: true },
    timezone: { type: String, required: true },
    used: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true }
);

sttQuotaSchema.index({ userId: 1, quotaDate: 1 }, { unique: true });

const SttQuota = mongoose.model<ISttQuota>('SttQuota', sttQuotaSchema);

export default SttQuota;
