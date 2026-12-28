import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '../src/errors/error-codes.js';
import type { FriendRequestDocument } from '../src/models/friend-request.model.js';
import type { UserDocument } from '../src/models/user.model.js';
import type { IBookRepository } from '../src/repositories/book.repository.js';
import type { IFriendRequestRepository } from '../src/repositories/friend-request.repository.js';
import type { IUserRepository } from '../src/repositories/user.repository.js';
import { AuthService } from '../src/services/auth.service.js';
import { FriendService } from '../src/services/friend.service.js';
import type { IMailService } from '../src/services/mail.service.js';

function createMockUserRepo(): IUserRepository {
  return {
    findByEmail: vi.fn(),
    findById: vi.fn(),
    findByResetCode: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    searchByName: vi.fn(),
    areFriends: vi.fn(),
    addMutualFriendship: vi.fn(),
    removeMutualFriendship: vi.fn(),
    findFriendsByUserId: vi.fn()
  };
}

function createMockFriendRequestRepo(): IFriendRequestRepository {
  return {
    findPendingBetweenUsers: vi.fn(),
    findPendingReceivedByUser: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    deleteAllBetweenUsers: vi.fn()
  };
}

function createMockBookRepo(): IBookRepository {
  return {
    create: vi.fn(),
    findAllByUserId: vi.fn(),
    findByIdAndUserId: vi.fn(),
    updateByIdAndUserId: vi.fn(),
    deleteByIdAndUserId: vi.fn(),
    bulkUpdateOrder: vi.fn(),
    updateReadingYear: vi.fn(),
    deleteByReadingYear: vi.fn(),
    mergeGenres: vi.fn(),
    removeGenre: vi.fn()
  };
}

describe('AuthService', () => {
  it('throws EMAIL_ALREADY_EXISTS when registering an existing email', async () => {
    const userRepo = createMockUserRepo();
    const mailService: IMailService = { sendPasswordResetCode: vi.fn() };
    vi.mocked(userRepo.findByEmail).mockResolvedValue({} as UserDocument);

    const service = new AuthService(userRepo, mailService);

    await expect(
      service.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123'
      })
    ).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.EMAIL_ALREADY_EXISTS
    });
  });

  it('returns a signed JWT token on valid login', async () => {
    const userRepo = createMockUserRepo();
    const mailService: IMailService = { sendPasswordResetCode: vi.fn() };
    const hashedPassword = await bcrypt.hash('secret123', 4);
    vi.mocked(userRepo.findByEmail).mockResolvedValue({
      _id: new Types.ObjectId('507f1f77bcf86cd799439011'),
      email: 'alice@example.com',
      password: hashedPassword
    } as unknown as UserDocument);

    const service = new AuthService(userRepo, mailService);
    const result = await service.login({
      email: 'alice@example.com',
      password: 'secret123'
    });

    expect(typeof result.token).toBe('string');
    expect(result.token.split('.')).toHaveLength(3);
  });

  it('throws INVALID_CREDENTIALS when password does not match', async () => {
    const userRepo = createMockUserRepo();
    const mailService: IMailService = { sendPasswordResetCode: vi.fn() };
    const hashedPassword = await bcrypt.hash('secret123', 4);
    vi.mocked(userRepo.findByEmail).mockResolvedValue({
      _id: new Types.ObjectId('507f1f77bcf86cd799439011'),
      email: 'alice@example.com',
      password: hashedPassword
    } as unknown as UserDocument);

    const service = new AuthService(userRepo, mailService);

    await expect(
      service.login({
        email: 'alice@example.com',
        password: 'wrong-password'
      })
    ).rejects.toMatchObject({
      statusCode: 401,
      code: ERROR_CODES.INVALID_CREDENTIALS
    });
  });
});

describe('FriendService', () => {
  it('prevents sending a friend request to yourself', async () => {
    const service = new FriendService(
      createMockUserRepo(),
      createMockFriendRequestRepo(),
      createMockBookRepo()
    );

    await expect(
      service.sendFriendRequest(
        '507f1f77bcf86cd799439011',
        '507f1f77bcf86cd799439011'
      )
    ).rejects.toMatchObject({
      statusCode: 400,
      code: ERROR_CODES.CANNOT_ADD_SELF
    });
  });

  it('escapes regex metacharacters in searchUsers', async () => {
    const userRepo = createMockUserRepo();
    vi.mocked(userRepo.searchByName).mockResolvedValue([]);
    const service = new FriendService(
      userRepo,
      createMockFriendRequestRepo(),
      createMockBookRepo()
    );

    await service.searchUsers('507f1f77bcf86cd799439011', 'a.*(b)+');

    expect(userRepo.searchByName).toHaveBeenCalledWith(
      'a\\.\\*\\(b\\)\\+',
      '507f1f77bcf86cd799439011'
    );
  });

  it('blocks accepting a friend request if status is not pending', async () => {
    const userRepo = createMockUserRepo();
    const requestRepo = createMockFriendRequestRepo();
    const receiverId = new Types.ObjectId('507f1f77bcf86cd799439011');
    const senderId = new Types.ObjectId('507f1f77bcf86cd799439012');

    vi.mocked(requestRepo.findById).mockResolvedValue({
      sender: senderId,
      receiver: receiverId,
      status: 'accepted'
    } as unknown as FriendRequestDocument);

    const service = new FriendService(
      userRepo,
      requestRepo,
      createMockBookRepo()
    );

    await expect(
      service.acceptFriendRequest(
        receiverId.toString(),
        '507f1f77bcf86cd799439099'
      )
    ).rejects.toMatchObject({
      statusCode: 409,
      code: ERROR_CODES.FRIEND_REQUEST_NOT_PENDING
    });
  });

  it('forbids viewing books of non-friends', async () => {
    const userRepo = createMockUserRepo();
    vi.mocked(userRepo.areFriends).mockResolvedValue(false);
    const service = new FriendService(
      userRepo,
      createMockFriendRequestRepo(),
      createMockBookRepo()
    );

    await expect(
      service.getFriendBooks(
        '507f1f77bcf86cd799439011',
        '507f1f77bcf86cd799439012'
      )
    ).rejects.toMatchObject({
      statusCode: 403,
      code: ERROR_CODES.NOT_FRIENDS
    });
  });

  it('rejects a pending friend request when requested by its receiver', async () => {
    const requestRepo = createMockFriendRequestRepo();
    const receiverId = new Types.ObjectId('507f1f77bcf86cd799439011');
    const requestDoc = {
      sender: new Types.ObjectId('507f1f77bcf86cd799439012'),
      receiver: receiverId,
      status: 'pending'
    } as unknown as FriendRequestDocument;

    vi.mocked(requestRepo.findById).mockResolvedValue(requestDoc);
    vi.mocked(requestRepo.save).mockResolvedValue(requestDoc);

    const service = new FriendService(
      createMockUserRepo(),
      requestRepo,
      createMockBookRepo()
    );

    await service.rejectFriendRequest(
      receiverId.toString(),
      '507f1f77bcf86cd799439099'
    );

    expect(requestDoc.status).toBe('rejected');
    expect(requestRepo.save).toHaveBeenCalledWith(requestDoc);
  });

  it('forbids rejecting a friend request belonging to another receiver', async () => {
    const requestRepo = createMockFriendRequestRepo();
    vi.mocked(requestRepo.findById).mockResolvedValue({
      sender: new Types.ObjectId('507f1f77bcf86cd799439012'),
      receiver: new Types.ObjectId('507f1f77bcf86cd799439013'),
      status: 'pending'
    } as unknown as FriendRequestDocument);

    const service = new FriendService(
      createMockUserRepo(),
      requestRepo,
      createMockBookRepo()
    );

    await expect(
      service.rejectFriendRequest(
        '507f1f77bcf86cd799439011',
        '507f1f77bcf86cd799439099'
      )
    ).rejects.toMatchObject({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN
    });
  });
});
