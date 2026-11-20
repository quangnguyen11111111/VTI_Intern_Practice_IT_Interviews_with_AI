// Tác dụng: Bảng cấp độ kinh nghiệm (Fresher, Junior, Middle, Senior, ...).
import mongoose, { Schema, Document } from 'mongoose';

export interface ILevel extends Document {
  code: string;
  name: string;
  description?: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: Date;
  updatedAt: Date;
}

const levelSchema = new Schema<ILevel>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
    },
  },
  {
    timestamps: true,
  }
);

// code is implicitly indexed by unique: true
levelSchema.index({ status: 1 });

const Level = mongoose.model<ILevel>('Level', levelSchema);

export default Level;
