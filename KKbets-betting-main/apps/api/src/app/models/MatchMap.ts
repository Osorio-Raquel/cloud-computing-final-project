import * as mongoose from 'mongoose';
import { MatchStatus } from '@kkbets/api-interfaces';

export interface IMatchMapDocument extends mongoose.Document {
  match: mongoose.Types.ObjectId;
  mapNumber: number;
  status: MatchStatus;
  winnerTeam?: mongoose.Types.ObjectId;
  winnerSide?: 'home' | 'away' | null;
  homeKills: number;
  awayKills: number;
  durationMinutes: number;
  firstBloodSide?: 'home' | 'away' | null;
  firstTowerSide?: 'home' | 'away' | null;
  firstDragonSide?: 'home' | 'away' | null;
  firstBaronSide?: 'home' | 'away' | null;
}

const matchMapSchema = new mongoose.Schema<IMatchMapDocument>(
  {
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      index: true
    },
    mapNumber: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    status: {
      type: String,
      enum: Object.values(MatchStatus),
      default: MatchStatus.UPCOMING
    },
    winnerTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team'
    },
    winnerSide: {
      type: String,
      enum: ['home', 'away', null],
      default: null
    },
    homeKills: { type: Number, default: 0, min: 0 },
    awayKills: { type: Number, default: 0, min: 0 },
    durationMinutes: { type: Number, default: 0, min: 0 },
    firstBloodSide: { type: String, enum: ['home', 'away', null], default: null },
    firstTowerSide: { type: String, enum: ['home', 'away', null], default: null },
    firstDragonSide: { type: String, enum: ['home', 'away', null], default: null },
    firstBaronSide: { type: String, enum: ['home', 'away', null], default: null }
  },
  { timestamps: true }
);

matchMapSchema.index({ match: 1, mapNumber: 1 }, { unique: true });

export const MatchMap = mongoose.model<IMatchMapDocument>('MatchMap', matchMapSchema);
