import * as mongoose from 'mongoose';
import { BetStatus, MarketType } from '@kkbets/api-interfaces';

export interface IBetSelectionDocument extends mongoose.Document {
  bet: mongoose.Types.ObjectId;
  match: mongoose.Types.ObjectId;
  market: mongoose.Types.ObjectId;
  selection: mongoose.Types.ObjectId;
  marketType: MarketType;
  marketName: string;
  selectionKey: string;
  selectionLabel: string;
  matchTitle: string;
  oddsAtPlacement: number;
  status: BetStatus;
  settledAt?: Date;
}

const betSelectionSchema = new mongoose.Schema<IBetSelectionDocument>(
  {
    bet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bet',
      required: true,
      index: true
    },
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      index: true
    },
    market: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BettingMarket',
      required: true,
      index: true
    },
    selection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MarketSelection',
      required: true
    },
    marketType: {
      type: String,
      enum: Object.values(MarketType),
      required: true
    },
    marketName: { type: String, required: true },
    selectionKey: { type: String, required: true },
    selectionLabel: { type: String, required: true },
    matchTitle: { type: String, required: true },
    oddsAtPlacement: {
      type: Number,
      required: true,
      min: 1.01
    },
    status: {
      type: String,
      enum: Object.values(BetStatus),
      default: BetStatus.PENDING,
      index: true
    },
    settledAt: { type: Date }
  },
  { timestamps: true }
);

betSelectionSchema.index({ bet: 1, market: 1 }, { unique: true });

export const BetSelection = mongoose.model<IBetSelectionDocument>('BetSelection', betSelectionSchema);
