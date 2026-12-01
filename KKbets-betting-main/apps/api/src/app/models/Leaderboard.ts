import * as mongoose from 'mongoose';
import { LeaderboardPeriod } from '@kkbets/api-interfaces';

export interface ILeaderboardEntry {
  rank: number;
  user: mongoose.Types.ObjectId;
  username: string;
  avatarUrl?: string;
  points: number;
  betsWon: number;
  betsTotal: number;
  winRate: number;
  winStreak: number;
  profit: number;
}

export interface ILeaderboardDocument extends mongoose.Document {
  period: LeaderboardPeriod;
  periodKey: string;
  entries: ILeaderboardEntry[];
  generatedAt: Date;
}

const leaderboardSchema = new mongoose.Schema<ILeaderboardDocument>(
  {
    period: {
      type: String,
      enum: Object.values(LeaderboardPeriod),
      required: true
    },
    periodKey: {
      type: String,
      required: true
    },
    entries: [
      {
        rank: { type: Number, required: true },
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        username: { type: String, required: true },
        avatarUrl: { type: String, default: '' },
        points: { type: Number, default: 0 },
        betsWon: { type: Number, default: 0 },
        betsTotal: { type: Number, default: 0 },
        winRate: { type: Number, default: 0 },
        winStreak: { type: Number, default: 0 },
        profit: { type: Number, default: 0 }
      }
    ],
    generatedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

leaderboardSchema.index({ period: 1, periodKey: 1 }, { unique: true });

export const Leaderboard = mongoose.model<ILeaderboardDocument>('Leaderboard', leaderboardSchema);
