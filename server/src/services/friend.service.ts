import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';
import type { BookDocument } from '../models/book.model.js';
import type { FriendRequestDocument } from '../models/friend-request.model.js';
import {
  bookRepository,
  type IBookRepository
} from '../repositories/book.repository.js';
import {
  friendRequestRepository,
  type IFriendRequestRepository
} from '../repositories/friend-request.repository.js';
import {
  userRepository,
  type IUserRepository
} from '../repositories/user.repository.js';
import type { UserPublicProfile } from '../types/user.types.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class FriendService {
  constructor(
    private readonly users: IUserRepository = userRepository,
    private readonly friendRequests: IFriendRequestRepository = friendRequestRepository,
    private readonly books: IBookRepository = bookRepository
  ) {}

  public async searchUsers(
    currentUserId: string,
    query: string
  ): Promise<UserPublicProfile[]> {
    const escapedQuery = escapeRegex(query);
    return this.users.searchByName(escapedQuery, currentUserId);
  }

  public async sendFriendRequest(
    senderId: string,
    receiverId: string
  ): Promise<FriendRequestDocument> {
    if (senderId === receiverId) {
      throw new AppError(
        400,
        ERROR_CODES.CANNOT_ADD_SELF,
        'You cannot send a friend request to yourself.'
      );
    }

    const receiver = await this.users.findById(receiverId);
    if (!receiver) {
      throw new AppError(
        404,
        ERROR_CODES.USER_NOT_FOUND,
        'Target user was not found.'
      );
    }

    const alreadyFriends = await this.users.areFriends(senderId, receiverId);
    if (alreadyFriends) {
      throw new AppError(
        409,
        ERROR_CODES.ALREADY_FRIENDS,
        'You are already friends with this user.'
      );
    }

    const existingRequest = await this.friendRequests.findPendingBetweenUsers(
      senderId,
      receiverId
    );
    if (existingRequest) {
      throw new AppError(
        409,
        ERROR_CODES.FRIEND_REQUEST_ALREADY_EXISTS,
        'A pending friend request already exists between these users.'
      );
    }

    return this.friendRequests.create(senderId, receiverId);
  }

  public async getPendingRequests(
    userId: string
  ): Promise<FriendRequestDocument[]> {
    return this.friendRequests.findPendingReceivedByUser(userId);
  }

  public async acceptFriendRequest(
    userId: string,
    requestId: string
  ): Promise<void> {
    const request = await this.friendRequests.findById(requestId);
    if (!request) {
      throw new AppError(
        404,
        ERROR_CODES.FRIEND_REQUEST_NOT_FOUND,
        'Friend request was not found.'
      );
    }

    if (request.receiver.toString() !== userId) {
      throw new AppError(
        403,
        ERROR_CODES.FORBIDDEN,
        'You are not authorized to accept this friend request.'
      );
    }

    if (request.status !== 'pending') {
      throw new AppError(
        409,
        ERROR_CODES.FRIEND_REQUEST_NOT_PENDING,
        'This friend request has already been processed.'
      );
    }

    const senderId = request.sender.toString();
    const receiverId = request.receiver.toString();

    const [sender, receiver] = await Promise.all([
      this.users.findById(senderId),
      this.users.findById(receiverId)
    ]);

    if (!sender || !receiver) {
      throw new AppError(
        404,
        ERROR_CODES.USER_NOT_FOUND,
        'One of the users in this friend request no longer exists.'
      );
    }

    request.status = 'accepted';
    await this.friendRequests.save(request);
    await this.users.addMutualFriendship(senderId, receiverId);
  }

  public async rejectFriendRequest(
    userId: string,
    requestId: string
  ): Promise<void> {
    const request = await this.friendRequests.findById(requestId);
    if (!request) {
      throw new AppError(
        404,
        ERROR_CODES.FRIEND_REQUEST_NOT_FOUND,
        'Friend request was not found.'
      );
    }

    if (request.receiver.toString() !== userId) {
      throw new AppError(
        403,
        ERROR_CODES.FORBIDDEN,
        'You are not authorized to reject this friend request.'
      );
    }

    if (request.status !== 'pending') {
      throw new AppError(
        409,
        ERROR_CODES.FRIEND_REQUEST_NOT_PENDING,
        'This friend request has already been processed.'
      );
    }

    request.status = 'rejected';
    await this.friendRequests.save(request);
  }

  public async getFriends(userId: string): Promise<UserPublicProfile[]> {
    return this.users.findFriendsByUserId(userId);
  }

  public async getFriendBooks(
    userId: string,
    friendId: string
  ): Promise<BookDocument[]> {
    const isFriend = await this.users.areFriends(userId, friendId);
    if (!isFriend) {
      throw new AppError(
        403,
        ERROR_CODES.NOT_FRIENDS,
        'You are not friends with this user.'
      );
    }

    return this.books.findAllByUserId(friendId);
  }

  public async removeFriend(userId: string, friendId: string): Promise<void> {
    await this.users.removeMutualFriendship(userId, friendId);
    await this.friendRequests.deleteAllBetweenUsers(userId, friendId);
  }
}

export const friendService = new FriendService();
