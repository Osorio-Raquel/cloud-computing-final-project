import * as Joi from 'joi';
import * as mongoose from 'mongoose';

export interface ITeamDocument extends mongoose.Document {
  name: string;
  shortName: string;
  slug: string;
  logoUrl: string;
  image?: string;
  region: string;
  country: string;
  league: string;
  game: mongoose.Types.ObjectId;
  matchesPlayed: number;
  wins: number;
  losses: number;
  winRate: number;
  recentForm: ('W' | 'L')[];
  primaryColor: string;
  description?: string;
  isSimulated: boolean;
}

const teamSchema = new mongoose.Schema<ITeamDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    shortName: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    logoUrl: {
      type: String,
      default: ''
    },
    image: {
      type: String,
      default: ''
    },
    region: {
      type: String,
      required: true,
      default: 'LCK',
      index: true
    },
    country: {
      type: String,
      required: true,
      default: 'South Korea'
    },
    league: {
      type: String,
      required: true,
      default: 'LCK',
      index: true
    },
    game: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      index: true
    },
    matchesPlayed: {
      type: Number,
      default: 0,
      min: 0
    },
    wins: {
      type: Number,
      default: 0,
      min: 0
    },
    losses: {
      type: Number,
      default: 0,
      min: 0
    },
    winRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    recentForm: {
      type: [String],
      enum: ['W', 'L'],
      default: []
    },
    primaryColor: {
      type: String,
      default: '#2563EB'
    },
    description: {
      type: String,
      default: ''
    },
    isSimulated: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

teamSchema.pre('save', function (next) {
  if (!this.logoUrl && this.image) this.logoUrl = this.image;
  if (!this.image && this.logoUrl) this.image = this.logoUrl;
  if (this.matchesPlayed > 0) {
    this.winRate = +((this.wins / this.matchesPlayed) * 100).toFixed(1);
  }
  next();
});

export const Team = mongoose.model<ITeamDocument>('Team', teamSchema);

export function validateTeam(team: Record<string, unknown>): Joi.ValidationResult {
  const schema = Joi.object({
    name: Joi.string().min(2).max(80).required(),
    shortName: Joi.string().min(2).max(10).required(),
    slug: Joi.string().min(2).max(80),
    logoUrl: Joi.string().allow(''),
    image: Joi.string().allow(''),
    region: Joi.string().default('LCK'),
    country: Joi.string().default('South Korea'),
    league: Joi.string().default('LCK'),
    game: Joi.string(),
    primaryColor: Joi.string().default('#2563EB'),
    description: Joi.string().allow(''),
    isSimulated: Joi.boolean()
  }).unknown(true);

  return schema.validate(team);
}
