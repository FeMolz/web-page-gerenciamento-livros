import type { Request, Response } from 'express';
import {
  friendService,
  type FriendService
} from '../services/friend.service.js';
import {
  getAuthenticatedUserId,
  getRequiredParam
} from './controller-utils.js';

export class FriendController {
  constructor(private readonly service: FriendService = friendService) {}

  public searchUsers = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const query = String(req.validatedQuery?.q ?? '');
    const users = await this.service.searchUsers(userId, query);
    res.status(200).json(users);
  };

  public sendFriendRequest = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const { receiverId } = req.body as { receiverId: string };
    const request = await this.service.sendFriendRequest(userId, receiverId);
    res.status(201).json({
      message: 'Friend request sent successfully.',
      request
    });
  };

  public getPendingRequests = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const requests = await this.service.getPendingRequests(userId);
    res.status(200).json(requests);
  };

  public acceptFriendRequest = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const requestId = getRequiredParam(req, 'requestId');
    await this.service.acceptFriendRequest(userId, requestId);
    res.status(200).json({
      message: 'Friend request accepted successfully.'
    });
  };

  public rejectFriendRequest = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const requestId = getRequiredParam(req, 'requestId');
    await this.service.rejectFriendRequest(userId, requestId);
    res.status(200).json({
      message: 'Friend request declined successfully.'
    });
  };

  public getFriends = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const friends = await this.service.getFriends(userId);
    res.status(200).json(friends);
  };

  public getFriendBooks = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const friendId = getRequiredParam(req, 'friendId');
    const books = await this.service.getFriendBooks(userId, friendId);
    res.status(200).json(books);
  };

  public removeFriend = async (req: Request, res: Response): Promise<void> => {
    const userId = getAuthenticatedUserId(req);
    const friendId = getRequiredParam(req, 'friendId');
    await this.service.removeFriend(userId, friendId);
    res.status(200).json({
      message: 'Friend removed successfully.'
    });
  };
}

export const friendController = new FriendController();
