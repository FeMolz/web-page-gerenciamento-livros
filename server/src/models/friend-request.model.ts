import mongoose, { type HydratedDocument, Schema, type Types } from 'mongoose';
import {
  FRIEND_REQUEST_STATUSES,
  type FriendRequestStatus
} from '../types/friend.types.js';

export interface IFriendRequest {
  sender: Types.ObjectId;
  receiver: Types.ObjectId;
  status: FriendRequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type FriendRequestDocument = HydratedDocument<IFriendRequest>;

const friendRequestSchema = new Schema<IFriendRequest>(
  {
    sender: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    receiver: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    status: {
      type: String,
      enum: FRIEND_REQUEST_STATUSES,
      default: 'pending'
    }
  },
  {
    timestamps: true
  }
);

friendRequestSchema.index({ sender: 1, receiver: 1, status: 1 });

export const FriendRequestModel = mongoose.model<IFriendRequest>(
  'FriendRequest',
  friendRequestSchema
);
