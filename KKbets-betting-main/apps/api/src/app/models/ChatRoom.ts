import * as mongoose from 'mongoose';

export interface IChatRoomDocument extends mongoose.Document {
  slug: string;
  name: string;
  type: 'general' | 'match';
  match?: mongoose.Types.ObjectId;
  description?: string;
  slowModeSeconds: number;
  active: boolean;
}

const chatRoomSchema = new mongoose.Schema<IChatRoomDocument>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['general', 'match'],
      default: 'general',
      index: true
    },
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      sparse: true,
      index: true
    },
    description: { type: String, default: '' },
    slowModeSeconds: { type: Number, default: 3, min: 0 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const ChatRoom = mongoose.model<IChatRoomDocument>('ChatRoom', chatRoomSchema);
