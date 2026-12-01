import * as mongoose from 'mongoose';
import { RoleName } from '@kkbets/api-interfaces';

export interface IRoleDocument extends mongoose.Document {
  name: RoleName;
  permissions: string[];
  description: string;
}

const roleSchema = new mongoose.Schema<IRoleDocument>(
  {
    name: {
      type: String,
      enum: Object.values(RoleName),
      required: true,
      unique: true,
      index: true
    },
    permissions: {
      type: [String],
      default: []
    },
    description: {
      type: String,
      default: ''
    }
  },
  { timestamps: true }
);

export const Role = mongoose.model<IRoleDocument>('Role', roleSchema);
