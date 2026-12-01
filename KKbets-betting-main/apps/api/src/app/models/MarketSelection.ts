import * as mongoose from 'mongoose';
import { SelectionStatus } from '@kkbets/api-interfaces';

export interface IMarketSelectionDocument extends mongoose.Document {
  market: mongoose.Types.ObjectId;
  match: mongoose.Types.ObjectId;
  key: string;
  label: string;
  odds: number;
  impliedProbability: number;
  status: SelectionStatus;
}

const marketSelectionSchema = new mongoose.Schema<IMarketSelectionDocument>(
  {
    market: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BettingMarket',
      required: true,
      index: true
    },
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      index: true
    },
    key: {
      type: String,
      required: true,
      trim: true
    },
    label: {
      type: String,
      required: true,
      trim: true
    },
    odds: {
      type: Number,
      required: true,
      min: 1.01,
      max: 100
    },
    impliedProbability: {
      type: Number,
      default: 0.5
    },
    status: {
      type: String,
      enum: Object.values(SelectionStatus),
      default: SelectionStatus.ACTIVE,
      index: true
    }
  },
  { timestamps: true }
);

marketSelectionSchema.index({ market: 1, key: 1 }, { unique: true });

marketSelectionSchema.pre('save', function (next) {
  if (this.odds && this.odds >= 1.01) {
    this.impliedProbability = +(1 / this.odds).toFixed(4);
  }
  next();
});

export const MarketSelection = mongoose.model<IMarketSelectionDocument>('MarketSelection', marketSelectionSchema);
