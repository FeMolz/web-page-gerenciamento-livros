import mongoose, { type HydratedDocument, Schema, type Types } from 'mongoose';

export interface IUser {
  name: string;
  email: string;
  password: string;
  resetCode: string | null;
  resetCodeExpires: Date | null;
  friends: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

export type UserDocument = HydratedDocument<IUser>;

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 255
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 6,
      maxlength: 255,
      unique: true
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      maxlength: 1024
    },
    resetCode: {
      type: String,
      default: null
    },
    resetCodeExpires: {
      type: Date,
      default: null
    },
    friends: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User'
      }
    ]
  },
  {
    timestamps: true
  }
);

export const UserModel = mongoose.model<IUser>('User', userSchema);
