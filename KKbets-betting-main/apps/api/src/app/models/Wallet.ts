import * as mongoose from 'mongoose';

export interface IWalletDocument extends mongoose.Document {
  user: mongoose.Types.ObjectId;
  balance: number;
  totalStaked: number;
  totalWon: number;
  totalLost: number;
  totalBonusEarned: number;
  currency: 'KKB';
  updatedAt: Date;
}

const walletSchema = new mongoose.Schema<IWalletDocument>(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    balance: {
      type: Number,
      required: true,
      default: () => Number(process.env.INITIAL_VIRTUAL_POINTS || 10000),
      min: 0
    },
    totalStaked: { type: Number, default: 0, min: 0 },
    totalWon: { type: Number, default: 0, min: 0 },
    totalLost: { type: Number, default: 0, min: 0 },
    totalBonusEarned: { type: Number, default: 0, min: 0 },
    currency: {
      type: String,
      enum: ['KKB'],
      default: 'KKB'
    }
  },
  { timestamps: true }
);

export const Wallet = mongoose.model<IWalletDocument>('Wallet', walletSchema);
