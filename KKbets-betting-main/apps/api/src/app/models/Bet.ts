import * as mongoose from 'mongoose';
import { BetCategory, BetStatus } from '@kkbets/api-interfaces';

export interface IBetDocument extends mongoose.Document {
  user: mongoose.Types.ObjectId;
  idempotencyKey?: string;
  betType: BetCategory;
  stake: number;
  totalOdds: number;
  potentialPayout: number;
  actualPayout: number;
  status: BetStatus;
  selectionsCount: number;
  settledAt?: Date;
  settlementVersion: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const betSchema = new mongoose.Schema<IBetDocument>(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    idempotencyKey: {
      type: String,
      sparse: true,
      unique: true
    },
    betType: {
      type: String,
      enum: Object.values(BetCategory),
      required: true,
      default: BetCategory.SINGLE
    },
    stake: {
      type: Number,
      required: true,
      min: 10
    },
    totalOdds: {
      type: Number,
      required: true,
      min: 1.01
    },
    potentialPayout: {
      type: Number,
      required: true,
      min: 1
    },
    actualPayout: {
      type: Number,
      default: 0,
      min: 0
    },
    status: {
      type: String,
      enum: Object.values(BetStatus),
      default: BetStatus.PENDING,
      index: true
    },
    selectionsCount: {
      type: Number,
      required: true,
      min: 1
    },
    settledAt: { type: Date },
    settlementVersion: { type: Number, default: 0 },
    notes: { type: String, default: '' }
  },
  { timestamps: true }
);

betSchema.index({ user: 1, createdAt: -1 });
betSchema.index({ status: 1, createdAt: -1 });

export const Bet = mongoose.model<IBetDocument>('Bet', betSchema);
