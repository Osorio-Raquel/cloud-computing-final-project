import * as mongoose from 'mongoose';
import { WalletTransactionType } from '@kkbets/api-interfaces';

export interface IWalletTransactionDocument extends mongoose.Document {
  wallet: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  type: WalletTransactionType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceType: 'bet' | 'reward' | 'admin' | 'system';
  referenceId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const walletTransactionSchema = new mongoose.Schema<IWalletTransactionDocument>(
  {
    wallet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Wallet',
      required: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: Object.values(WalletTransactionType),
      required: true,
      index: true
    },
    amount: {
      type: Number,
      required: true
    },
    balanceBefore: {
      type: Number,
      required: true,
      min: 0
    },
    balanceAfter: {
      type: Number,
      required: true,
      min: 0
    },
    referenceType: {
      type: String,
      enum: ['bet', 'reward', 'admin', 'system'],
      default: 'system'
    },
    referenceId: { type: String, index: true },
    description: { type: String, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed }
  },
  { timestamps: true }
);

walletTransactionSchema.index({ user: 1, createdAt: -1 });

export const WalletTransaction = mongoose.model<IWalletTransactionDocument>(
  'WalletTransaction',
  walletTransactionSchema
);
