import * as mongoose from 'mongoose';

export interface IUserAchievementDocument extends mongoose.Document {
  user: mongoose.Types.ObjectId;
  reward: mongoose.Types.ObjectId;
  claimKey: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
  claimedAt?: Date;
}

const userAchievementSchema = new mongoose.Schema<IUserAchievementDocument>(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    reward: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Reward',
      required: true,
      index: true
    },
    // Guarantees anti-duplicate reward claiming per user + reward + period (e.g. "DAILY:2026-12-01" or "ONCE")
    claimKey: {
      type: String,
      required: true
    },
    progress: { type: Number, default: 0, min: 0 },
    completed: { type: Boolean, default: false },
    claimed: { type: Boolean, default: false },
    claimedAt: { type: Date }
  },
  { timestamps: true }
);

userAchievementSchema.index({ user: 1, reward: 1, claimKey: 1 }, { unique: true });

export const UserAchievement = mongoose.model<IUserAchievementDocument>('UserAchievement', userAchievementSchema);
