import * as mongoose from 'mongoose';
import { RewardType } from '@kkbets/api-interfaces';

export interface IRewardDocument extends mongoose.Document {
  code: string;
  title: string;
  description: string;
  type: RewardType;
  pointsReward: number;
  icon: string;
  badgeColor: string;
  requirementType:
    | 'daily'
    | 'bets_count'
    | 'wins_count'
    | 'streak_days'
    | 'win_streak'
    | 'combo_bet'
    | 'chat_messages';
  requirementTarget: number;
  repeatable: boolean;
  cooldownHours: number;
  active: boolean;
}

const rewardSchema = new mongoose.Schema<IRewardDocument>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    type: {
      type: String,
      enum: Object.values(RewardType),
      required: true,
      index: true
    },
    pointsReward: { type: Number, required: true, min: 0 },
    icon: { type: String, default: 'trophy' },
    badgeColor: { type: String, default: '#00D4FF' },
    requirementType: {
      type: String,
      enum: ['daily', 'bets_count', 'wins_count', 'streak_days', 'win_streak', 'combo_bet', 'chat_messages'],
      required: true
    },
    requirementTarget: { type: Number, default: 1, min: 1 },
    repeatable: { type: Boolean, default: false },
    cooldownHours: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const Reward = mongoose.model<IRewardDocument>('Reward', rewardSchema);
