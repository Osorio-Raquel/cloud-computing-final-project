import * as mongoose from 'mongoose';
import { MarketStatus, MarketType } from '@kkbets/api-interfaces';

export interface IBettingMarketDocument extends mongoose.Document {
  match: mongoose.Types.ObjectId;
  type: MarketType;
  name: string;
  description?: string;
  status: MarketStatus;
  closesAt: Date;
  settledAt?: Date;
  winningSelectionKey?: string;
  isSimulated: boolean;
}

const bettingMarketSchema = new mongoose.Schema<IBettingMarketDocument>(
  {
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: Object.values(MarketType),
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      enum: Object.values(MarketStatus),
      default: MarketStatus.OPEN,
      index: true
    },
    closesAt: {
      type: Date,
      required: true
    },
    settledAt: { type: Date },
    winningSelectionKey: { type: String },
    isSimulated: { type: Boolean, default: true }
  },
  { timestamps: true }
);

bettingMarketSchema.index({ match: 1, type: 1 }, { unique: true });

export const BettingMarket = mongoose.model<IBettingMarketDocument>('BettingMarket', bettingMarketSchema);
