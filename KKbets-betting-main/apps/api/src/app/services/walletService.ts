import * as mongoose from 'mongoose';
import { WalletTransactionType } from '@kkbets/api-interfaces';
import { Wallet, IWalletDocument } from '../models/Wallet';
import { WalletTransaction } from '../models/WalletTransaction';
import { User } from '../models/User';

export async function ensureWallet(userId: string): Promise<IWalletDocument> {
  let wallet = await Wallet.findOne({ user: userId });
  if (!wallet) {
    const user = await User.findById(userId);
    const initial = user?.points ?? Number(process.env.INITIAL_VIRTUAL_POINTS || 10000);
    wallet = await Wallet.create({
      user: userId,
      balance: Math.max(0, initial),
      currency: 'KKB'
    });
  }
  return wallet;
}

/**
 * Atomically debits points from a user's virtual wallet.
 * Uses a conditional filter `{ balance: { $gte: amount } }` so concurrent requests can NEVER produce a negative balance.
 */
export async function debitWallet(params: {
  userId: string;
  amount: number;
  type: WalletTransactionType;
  referenceType: 'bet' | 'reward' | 'admin' | 'system';
  referenceId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  session?: mongoose.ClientSession;
}) {
  const amount = Math.round(params.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('INVALID_AMOUNT');
  }

  await ensureWallet(params.userId);

  const incUpdate: Record<string, number> = { balance: -amount };
  if (params.type === WalletTransactionType.BET_STAKE) {
    incUpdate.totalStaked = amount;
  }

  const updatedWallet = await Wallet.findOneAndUpdate(
    { user: params.userId, balance: { $gte: amount } },
    { $inc: incUpdate },
    { new: true, session: params.session }
  );

  if (!updatedWallet) {
    throw new Error('INSUFFICIENT_BALANCE');
  }

  const balanceAfter = updatedWallet.balance;
  const balanceBefore = balanceAfter + amount;

  await User.findByIdAndUpdate(
    params.userId,
    { $set: { points: balanceAfter } },
    { session: params.session }
  );

  const tx = await WalletTransaction.create(
    [
      {
        wallet: updatedWallet._id,
        user: params.userId,
        type: params.type,
        amount: -amount,
        balanceBefore,
        balanceAfter,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        description: params.description,
        metadata: params.metadata
      }
    ],
    { session: params.session }
  );

  return { wallet: updatedWallet, transaction: tx[0] };
}

/**
 * Atomically credits points to a user's virtual wallet and records a ledger transaction.
 */
export async function creditWallet(params: {
  userId: string;
  amount: number;
  type: WalletTransactionType;
  referenceType: 'bet' | 'reward' | 'admin' | 'system';
  referenceId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  session?: mongoose.ClientSession;
}) {
  const amount = Math.round(params.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('INVALID_AMOUNT');
  }

  await ensureWallet(params.userId);

  const incUpdate: Record<string, number> = { balance: amount };
  if (params.type === WalletTransactionType.BET_WIN) {
    incUpdate.totalWon = amount;
  } else if (
    params.type === WalletTransactionType.DAILY_BONUS ||
    params.type === WalletTransactionType.MISSION_REWARD ||
    params.type === WalletTransactionType.ACHIEVEMENT_REWARD
  ) {
    incUpdate.totalBonusEarned = amount;
  }

  const updatedWallet = await Wallet.findOneAndUpdate(
    { user: params.userId },
    { $inc: incUpdate },
    { new: true, session: params.session }
  );

  if (!updatedWallet) {
    throw new Error('WALLET_NOT_FOUND');
  }

  const balanceAfter = updatedWallet.balance;
  const balanceBefore = balanceAfter - amount;

  await User.findByIdAndUpdate(
    params.userId,
    { $set: { points: balanceAfter } },
    { session: params.session }
  );

  const tx = await WalletTransaction.create(
    [
      {
        wallet: updatedWallet._id,
        user: params.userId,
        type: params.type,
        amount,
        balanceBefore,
        balanceAfter,
        referenceType: params.referenceType,
        referenceId: params.referenceId,
        description: params.description,
        metadata: params.metadata
      }
    ],
    { session: params.session }
  );

  return { wallet: updatedWallet, transaction: tx[0] };
}
