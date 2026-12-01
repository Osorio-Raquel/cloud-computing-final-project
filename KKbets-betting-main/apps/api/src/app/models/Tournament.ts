import * as mongoose from 'mongoose';
import { MatchStatus } from '@kkbets/api-interfaces';

export interface ITournamentStanding {
  team: mongoose.Types.ObjectId;
  played: number;
  wins: number;
  losses: number;
  points: number;
  mapDiff: number;
}

export interface ITournamentDocument extends mongoose.Document {
  name: string;
  shortName: string;
  slug: string;
  region: string;
  league: string;
  game: mongoose.Types.ObjectId;
  season: string;
  phase: string;
  status: MatchStatus;
  startDate: Date;
  endDate: Date;
  prizePool?: string;
  logoUrl?: string;
  teams: mongoose.Types.ObjectId[];
  standings: ITournamentStanding[];
  isSimulated: boolean;
}

const tournamentSchema = new mongoose.Schema<ITournamentDocument>(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    region: { type: String, required: true, index: true },
    league: {
      type: String,
      required: true,
      enum: ['LCK', 'LPL', 'LEC', 'LCS', 'Worlds', 'MSI', 'Other'],
      index: true
    },
    game: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: true,
      index: true
    },
    season: { type: String, default: '2026' },
    phase: { type: String, default: 'Regular Season' },
    status: {
      type: String,
      enum: Object.values(MatchStatus),
      default: MatchStatus.UPCOMING,
      index: true
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    prizePool: { type: String, default: 'Virtual Points Championship' },
    logoUrl: { type: String, default: '' },
    teams: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Team' }],
    standings: [
      {
        team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true },
        played: { type: Number, default: 0 },
        wins: { type: Number, default: 0 },
        losses: { type: Number, default: 0 },
        points: { type: Number, default: 0 },
        mapDiff: { type: Number, default: 0 }
      }
    ],
    isSimulated: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const Tournament = mongoose.model<ITournamentDocument>('Tournament', tournamentSchema);
