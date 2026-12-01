import * as mongoose from 'mongoose';

export interface IChatMessageDocument extends mongoose.Document {
  room: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  content: string;
  isDeleted: boolean;
  deletedBy?: mongoose.Types.ObjectId;
  deletedReason?: string;
  createdAt: Date;
}

const chatMessageSchema = new mongoose.Schema<IChatMessageDocument>(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChatRoom',
      required: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    deletedReason: { type: String, default: '' }
  },
  { timestamps: true }
);

chatMessageSchema.index({ room: 1, createdAt: -1 });

export const ChatMessage = mongoose.model<IChatMessageDocument>('ChatMessage', chatMessageSchema);
