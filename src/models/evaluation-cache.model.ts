// Tác dụng: Bộ đệm kết quả AI chấm điểm (SCORE-1, ADR 006): cùng người dùng nộp lại đúng bài đó (cùng câu hỏi, ý chính,
//   câu trả lời, prompt, model) thì dùng lại kết quả cũ, không gọi AI → cùng điểm, 0 token. Tự hết hạn sau 30 ngày.
import mongoose, { Document, Schema } from 'mongoose';

export const EVALUATION_CACHE_TTL_DAYS = 30;

export interface IEvaluationCacheDocument extends Document {
  userId: string;
  // sha256 cua noi dung cham (xem services/interview/evaluation-cache.ts); khong luu cau tra loi tho.
  cacheKey: string;
  promptVersion: string;
  // Ket qua AI da qua kiem tra, cau hoi danh so theo thu tu (questionIndex) thay cho id de dung lai o phien khac.
  result: unknown;
  hits: number;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EvaluationCacheSchema = new Schema<IEvaluationCacheDocument>(
  {
    userId: { type: String, required: true },
    cacheKey: { type: String, required: true },
    promptVersion: { type: String, required: true },
    result: { type: Schema.Types.Mixed, required: true },
    hits: { type: Number, default: 0, min: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

EvaluationCacheSchema.index({ userId: 1, cacheKey: 1 }, { unique: true });
EvaluationCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const EvaluationCacheModel = mongoose.model<IEvaluationCacheDocument>('EvaluationCache', EvaluationCacheSchema);
export default EvaluationCacheModel;
