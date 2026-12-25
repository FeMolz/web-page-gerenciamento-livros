import { Types } from 'mongoose';
import {
  FriendRequestModel,
  type FriendRequestDocument
} from '../models/friend-request.model.js';

export interface IFriendRequestRepository {
  findPendingBetweenUsers(
    firstUserId: string,
    secondUserId: string
  ): Promise<FriendRequestDocument | null>;
  findPendingReceivedByUser(receiverId: string): Promise<FriendRequestDocument[]>;
  findById(requestId: string): Promise<FriendRequestDocument | null>;
  create(senderId: string, receiverId: string): Promise<FriendRequestDocument>;
  save(request: FriendRequestDocument): Promise<FriendRequestDocument>;
  deleteAllBetweenUsers(firstUserId: string, secondUserId: string): Promise<void>;
}

export class FriendRequestRepository implements IFriendRequestRepository {
  public async findPendingBetweenUsers(
    firstUserId: string,
    secondUserId: string
  ): Promise<FriendRequestDocument | null> {
    return FriendRequestModel.findOne({
      status: 'pending',
      $or: [
        { sender: firstUserId, receiver: secondUserId },
        { sender: secondUserId, receiver: firstUserId }
      ]
    });
  }

  public async findPendingReceivedByUser(
    receiverId: string
  ): Promise<FriendRequestDocument[]> {
    return FriendRequestModel.find({
      receiver: receiverId,
      status: 'pending'
    }).populate('sender', 'name email');
  }

  public async findById(requestId: string): Promise<FriendRequestDocument | null> {
    return FriendRequestModel.findById(requestId);
  }

  public async create(
    senderId: string,
    receiverId: string
  ): Promise<FriendRequestDocument> {
    return FriendRequestModel.create({
      sender: new Types.ObjectId(senderId),
      receiver: new Types.ObjectId(receiverId)
    });
  }

  public async save(
    request: FriendRequestDocument
  ): Promise<FriendRequestDocument> {
    return request.save();
  }

  public async deleteAllBetweenUsers(
    firstUserId: string,
    secondUserId: string
  ): Promise<void> {
    await FriendRequestModel.deleteMany({
      $or: [
        { sender: firstUserId, receiver: secondUserId },
        { sender: secondUserId, receiver: firstUserId }
      ]
    });
  }
}

export const friendRequestRepository = new FriendRequestRepository();
