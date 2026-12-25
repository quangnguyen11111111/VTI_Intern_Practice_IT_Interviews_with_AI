// Tác dụng: Bảng hạn mức số phiên phỏng vấn mỗi ngày của từng người dùng.
import mongoose, { Document, Schema } from 'mongoose';

// REFUNDED (25/11/2026): luot da chot nhung duoc hoan vi worker sinh cau hoi that bai han
// (InterviewOperationProcessor.handleProviderFailure). Giu dong ghi de co dau vet va chong hoan hai lan.
export type InterviewQuotaReservationStatus =
  | 'RESERVED'
  | 'COMMITTED'
  | 'REFUNDED';

export interface IInterviewQuotaReservation {
  key: string;
  status: InterviewQuotaReservationStatus;
  createdAt: Date;
}

export interface IInterviewQuota extends Document {
  // DATA-1 (23/12/2026): ObjectId tham chieu users (truoc day luu String).
  userId: mongoose.Types.ObjectId;
  quotaDate: string;
  timezone: string;
  used: number;
  reservations: IInterviewQuotaReservation[];
  createdAt: Date;
  updatedAt: Date;
}

const interviewQuotaReservationSchema =
  new Schema<IInterviewQuotaReservation>(
    {
      key: {
        type: String,
        required: true,
      },
      status: {
        type: String,
        enum: ['RESERVED', 'COMMITTED', 'REFUNDED'],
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

const interviewQuotaSchema =
  new Schema<IInterviewQuota>(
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
        type: [interviewQuotaReservationSchema],
        default: [],
      },
    },
    {
      timestamps: true,
    }
  );

interviewQuotaSchema.index(
  {
    userId: 1,
    quotaDate: 1,
  },
  {
    unique: true,
  }
);

export const InterviewQuotaModel =
  mongoose.model<IInterviewQuota>(
    'InterviewQuota',
    interviewQuotaSchema
  );