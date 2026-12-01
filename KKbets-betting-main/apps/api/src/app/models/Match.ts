import * as mongoose from 'mongoose';
import { MatchStatus } from '@kkbets/api-interfaces';

export interface IMatchDocument extends mongoose.Document {
  externalId?: string;
  game: mongoose.Types.ObjectId;
  tournament: mongoose.Types.ObjectId;
  teamHome: mongoose.Types.ObjectId;
  teamAway: mongoose.Types.ObjectId;
  scheduledAt: Date;
  startedAt?: Date;
  finishedAt?: Date;
  bestOf: 1 | 3 | 5;
  status: MatchStatus;
  homeScore: number;
  awayScore: number;
  winner?: 'home' | 'away' | null;
  featured: boolean;
  streamUrl?: string;
  liveStats: {
    killsHome: number;
    killsAway: number;
    goldDiff: number;
    dragonsHome: number;
    dragonsAway: number;
    baronsHome: number;
    baronsAway: number;
    towersHome: number;
    towersAway: number;
    currentMap: number;
    durationMinutes: number;
  };
  dataSource: 'demo_seed' | 'riot_api' | 'pandascore' | 'manual';
  isSimulated: boolean;
}

const matchSchema = new mongoose.Schema<IMatchDocument>(
  {
    externalId: { type: String, sparse: true, index: true },
    game: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: true,
      index: true
    },
    tournament: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tournament',
      required: true,
      index: true
    },
    teamHome: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true
    },
    teamAway: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true,
      index: true
    },
    scheduledAt: {
      type: Date,
      required: true,
      index: true
    },
    startedAt: { type: Date },
    finishedAt: { type: Date },
    bestOf: {
      type: Number,
      enum: [1, 3, 5],
      default: 3
    },
    status: {
      type: String,
      enum: Object.values(MatchStatus),
      default: MatchStatus.UPCOMING,
      index: true
    },
    homeScore: { type: Number, default: 0, min: 0 },
    awayScore: { type: Number, default: 0, min: 0 },
    winner: {
      type: String,
      enum: ['home', 'away', null],
      default: null
    },
    featured: {
      type: Boolean,
      default: false,
      index: true
    },
    streamUrl: { type: String, default: '' },
    liveStats: {
      killsHome: { type: Number, default: 0 },
      killsAway: { type: Number, default: 0 },
      goldDiff: { type: Number, default: 0 },
      dragonsHome: { type: Number, default: 0 },
      dragonsAway: { type: Number, default: 0 },
      baronsHome: { type: Number, default: 0 },
      baronsAway: { type: Number, default: 0 },
      towersHome: { type: Number, default: 0 },
      towersAway: { type: Number, default: 0 },
      currentMap: { type: Number, default: 1 },
      durationMinutes: { type: Number, default: 0 }
    },
    dataSource: {
      type: String,
      enum: ['demo_seed', 'riot_api', 'pandascore', 'manual'],
      default: 'demo_seed'
    },
    isSimulated: { type: Boolean, default: true }
  },
  { timestamps: true }
);

matchSchema.index({ status: 1, scheduledAt: 1 });
matchSchema.index({ tournament: 1, scheduledAt: 1 });

export const Match = mongoose.model<IMatchDocument>('Match', matchSchema);
