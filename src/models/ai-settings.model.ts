// Tác dụng: Bảng cấu hình AI dùng chung: trạng thái "cầu dao" (circuit breaker) theo từng loại thao
//   tác AI để tạm ngắt khi AI lỗi liên tục.
import mongoose, { Document, Schema } from 'mongoose';

// Single row keyed by SETTINGS_KEY — admin changes dailyTokenCeiling without a deploy (§8.11, §10.2).
export const AI_SETTINGS_KEY = 'GLOBAL';

export type ProviderCircuitStatus = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface IProviderCircuitState {
  operation: string;
  status: ProviderCircuitStatus;
  consecutiveFailures: number;
  openedAt: Date | null;
  nextRetryAt: Date | null;
}

export interface IAiSettings extends Document {
  key: string;
  dailyTokenCeiling: number;
  providerCircuitState: IProviderCircuitState[];
  updatedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const providerCircuitStateSchema = new Schema<IProviderCircuitState>(
  {
    operation: { type: String, required: true },
    status: { type: String, enum: ['CLOSED', 'OPEN', 'HALF_OPEN'], default: 'CLOSED', required: true },
    consecutiveFailures: { type: Number, default: 0, min: 0 },
    openedAt: { type: Date, default: null },
    nextRetryAt: { type: Date, default: null }
  },
  { _id: false }
);

const aiSettingsSchema = new Schema<IAiSettings>(
  {
    key: { type: String, required: true, unique: true, default: AI_SETTINGS_KEY },
    dailyTokenCeiling: { type: Number, required: true, min: 0 },
    providerCircuitState: { type: [providerCircuitStateSchema], default: [] },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

export const AiSettingsModel = mongoose.model<IAiSettings>('AiSettings', aiSettingsSchema);
