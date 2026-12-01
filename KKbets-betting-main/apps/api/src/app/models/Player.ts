import * as mongoose from 'mongoose';

export interface IPlayerDocument extends mongoose.Document {
  ign: string;
  realName: string;
  role: 'TOP' | 'JUNGLE' | 'MID' | 'ADC' | 'SUPPORT' | 'COACH';
  country: string;
  avatarUrl?: string;
  team: mongoose.Types.ObjectId;
  game: mongoose.Types.ObjectId;
  kda: number;
  csPerMin: number;
  killParticipation: number;
  gamesPlayed: number;
  isSimulated: boolean;
}

const playerSchema = new mongoose.Schema<IPlayerDocument>(
  {
    ign: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    realName: {
      type: String,
      required: true,
      trim: true
    },
    role: {
      type: String,
      enum: ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPPORT', 'COACH'],
      required: true
    },
    country: {
      type: String,
      required: true
    },
    avatarUrl: {
      type: String,
      default: ''
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true
    },
    game: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: true,
      index: true
    },
    kda: { type: Number, default: 3.5 },
    csPerMin: { type: Number, default: 8.2 },
    killParticipation: { type: Number, default: 65 },
    gamesPlayed: { type: Number, default: 20 },
    isSimulated: { type: Boolean, default: true }
  },
  { timestamps: true }
);

playerSchema.index({ team: 1, ign: 1 }, { unique: true });

export const Player = mongoose.model<IPlayerDocument>('Player', playerSchema);
