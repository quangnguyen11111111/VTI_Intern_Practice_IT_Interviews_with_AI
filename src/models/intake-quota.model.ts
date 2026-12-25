// Tác dụng: Bảng hạn mức tải JD/CV mỗi ngày của từng người dùng (giữ chỗ / xác nhận / trả lại).
import mongoose, { Document, Schema } from 'mongoose';

export type IntakeQuotaReservationStatus =
  | 'RESERVED'
  | 'COMMITTED';

export interface IIntakeQuotaReservation {
  key: string;
  status: IntakeQuotaReservationStatus;
  createdAt: Date;
}

export interface IIntakeQuota extends Document {
  // DATA-1 (23/12/2026): ObjectId tham chieu users (truoc day luu String).
  userId: mongoose.Types.ObjectId;
  quotaDate: string;
  timezone: string;
  used: number;
  reservations: IIntakeQuotaReservation[];
  createdAt: Date;
  updatedAt: Date;
}

const intakeQuotaReservationSchema =
  new Schema<IIntakeQuotaReservation>(
    {
      key: {
        type: String,
        required: true,
      },
      status: {
        type: String,
        enum: ['RESERVED', 'COMMITTED'],
        required: true,
      },
      createdAt: {
        type: Date,
        required: true,
        default: Date.now,
      },
    },
    {
      _id: false,
    }
  );

const intakeQuotaSchema =
  new Schema<IIntakeQuota>(
    {
      userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
      },

      quotaDate: {
        type: String,
        required: true,
      },

      timezone: {
        type: String,
        required: true,
      },

      used: {
        type: Number,
        required: true,
        default: 0,
        min: 0,
      },

      reservations: {
        type: [intakeQuotaReservationSchema],
        default: [],
      },
    },
    {
      timestamps: true,
    }
  );

intakeQuotaSchema.index(
  {
    userId: 1,
    quotaDate: 1,
  },
  {
    unique: true,
  }
);

export const IntakeQuotaModel =
  mongoose.model<IIntakeQuota>(
    'IntakeQuota',
    intakeQuotaSchema
  );
