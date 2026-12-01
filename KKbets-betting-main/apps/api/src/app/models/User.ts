import * as Joi from 'joi';
import * as mongoose from 'mongoose';
import * as jwt from 'jsonwebtoken';
import { RoleName } from '@kkbets/api-interfaces';

export interface IUserDocument extends mongoose.Document {
  email: string;
  username: string;
  passwordHash?: string;
  googleId?: string;
  role: mongoose.Types.ObjectId;
  roleName: RoleName;
  admin: boolean;
  points: number;
  avatarUrl?: string;
  showAvatar: boolean;
  bio?: string;
  isBanned: boolean;
  banReason?: string;
  bannedUntil?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  bonusDate?: Date;
  bonusStreak: number;
  preferences: {
    favoriteTeamId?: mongoose.Types.ObjectId;
    favoriteGameSlug: string;
    notificationsEnabled: boolean;
    compactOdds: boolean;
  };
  stats: {
    betsPlaced: number;
    betsWon: number;
    betsLost: number;
    betsVoid: number;
    totalStaked: number;
    totalWon: number;
    totalLost: number;
    sumOdds: number;
    winStreak: number;
    bestWinStreak: number;
  };
  badges: mongoose.Types.ObjectId[];
  createdDate: Date;
  generateAuthToken: () => string;
}

const userSchema = new mongoose.Schema<IUserDocument>(
  {
    email: {
      type: String,
      unique: true,
      required: true,
      lowercase: true,
      trim: true,
      index: true
    },
    username: {
      type: String,
      minlength: 2,
      maxlength: 25,
      unique: true,
      required: true,
      trim: true,
      index: true
    },
    passwordHash: {
      type: String,
      select: false
    },
    googleId: {
      type: String,
      sparse: true,
      index: true
    },
    role: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role'
    },
    roleName: {
      type: String,
      enum: Object.values(RoleName),
      default: RoleName.USER,
      index: true
    },
    admin: {
      type: Boolean,
      default: false
    },
    points: {
      type: Number,
      default: () => Number(process.env.INITIAL_VIRTUAL_POINTS || 10000),
      min: 0
    },
    avatarUrl: {
      type: String,
      default: ''
    },
    showAvatar: {
      type: Boolean,
      default: true
    },
    bio: {
      type: String,
      maxlength: 240,
      default: ''
    },
    isBanned: {
      type: Boolean,
      default: false,
      index: true
    },
    banReason: {
      type: String,
      default: ''
    },
    bannedUntil: {
      type: Date
    },
    passwordResetToken: {
      type: String,
      select: false
    },
    passwordResetExpires: {
      type: Date,
      select: false
    },
    bonusDate: {
      type: Date,
      default: () => new Date(Date.now() - 86400000)
    },
    bonusStreak: {
      type: Number,
      default: 0
    },
    preferences: {
      favoriteTeamId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Team'
      },
      favoriteGameSlug: {
        type: String,
        default: 'lol'
      },
      notificationsEnabled: {
        type: Boolean,
        default: true
      },
      compactOdds: {
        type: Boolean,
        default: false
      }
    },
    stats: {
      betsPlaced: { type: Number, default: 0 },
      betsWon: { type: Number, default: 0 },
      betsLost: { type: Number, default: 0 },
      betsVoid: { type: Number, default: 0 },
      totalStaked: { type: Number, default: 0 },
      totalWon: { type: Number, default: 0 },
      totalLost: { type: Number, default: 0 },
      sumOdds: { type: Number, default: 0 },
      winStreak: { type: Number, default: 0 },
      bestWinStreak: { type: Number, default: 0 }
    },
    badges: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Badge'
      }
    ],
    createdDate: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

userSchema.index({ points: -1 });
userSchema.index({ 'stats.betsWon': -1 });

userSchema.methods.generateAuthToken = function (): string {
  const secret = process.env.JWT_PRIVATE_KEY || 'kkbets_esports_dev_jwt_secret_change_in_prod';
  return jwt.sign(
    { _id: this._id, role: this.roleName, admin: this.admin },
    secret,
    { expiresIn: '7d' }
  );
};

export const User = mongoose.model<IUserDocument>('User', userSchema);

export function validateUser(user: Record<string, unknown>): Joi.ValidationResult {
  const schema = Joi.object({
    email: Joi.string().required().email(),
    username: Joi.string().min(2).max(25).required(),
    password: Joi.string().min(6).max(128),
    googleId: Joi.string(),
    points: Joi.number().min(0),
    showAvatar: Joi.boolean()
  }).unknown(true);

  return schema.validate(user);
}
