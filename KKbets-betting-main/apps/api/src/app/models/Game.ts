import * as mongoose from 'mongoose';

export interface IGameDocument extends mongoose.Document {
  slug: string;
  name: string;
  shortName: string;
  icon: string;
  bannerUrl?: string;
  active: boolean;
  description: string;
  metadata: {
    mapTerm: string;
    defaultBestOf: number;
  };
}

const gameSchema = new mongoose.Schema<IGameDocument>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    shortName: {
      type: String,
      required: true,
      trim: true
    },
    icon: {
      type: String,
      default: 'trophy'
    },
    bannerUrl: {
      type: String,
      default: ''
    },
    active: {
      type: Boolean,
      default: true,
      index: true
    },
    description: {
      type: String,
      default: ''
    },
    metadata: {
      mapTerm: { type: String, default: 'Mapa' },
      defaultBestOf: { type: Number, default: 3 }
    }
  },
  { timestamps: true }
);

export const Game = mongoose.model<IGameDocument>('Game', gameSchema);
