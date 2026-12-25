import { Types } from 'mongoose';
import { UserModel, type UserDocument } from '../models/user.model.js';
import type { UserPublicProfile } from '../types/user.types.js';

export interface CreateUserPersistenceData {
  name: string;
  email: string;
  password: string;
}

export interface IUserRepository {
  findByEmail(email: string): Promise<UserDocument | null>;
  findById(userId: string): Promise<UserDocument | null>;
  findByResetCode(
    email: string,
    code: string,
    now: Date
  ): Promise<UserDocument | null>;
  create(data: CreateUserPersistenceData): Promise<UserDocument>;
  save(user: UserDocument): Promise<UserDocument>;
  searchByName(escapedQuery: string, excludeUserId: string): Promise<UserPublicProfile[]>;
  areFriends(userId: string, friendId: string): Promise<boolean>;
  addMutualFriendship(firstUserId: string, secondUserId: string): Promise<void>;
  removeMutualFriendship(firstUserId: string, secondUserId: string): Promise<void>;
  findFriendsByUserId(userId: string): Promise<UserPublicProfile[]>;
}

interface PopulatedFriendDoc {
  _id: Types.ObjectId;
  name: string;
  email: string;
}

function isPopulatedFriendDoc(value: unknown): value is PopulatedFriendDoc {
  return (
    typeof value === 'object' &&
    value !== null &&
    '_id' in value &&
    'name' in value &&
    'email' in value
  );
}

export class UserRepository implements IUserRepository {
  public async findByEmail(email: string): Promise<UserDocument | null> {
    return UserModel.findOne({ email: email.toLowerCase() });
  }

  public async findById(userId: string): Promise<UserDocument | null> {
    return UserModel.findById(userId);
  }

  public async findByResetCode(
    email: string,
    code: string,
    now: Date
  ): Promise<UserDocument | null> {
    return UserModel.findOne({
      email: email.toLowerCase(),
      resetCode: code,
      resetCodeExpires: { $gt: now }
    });
  }

  public async create(data: CreateUserPersistenceData): Promise<UserDocument> {
    return UserModel.create(data);
  }

  public async save(user: UserDocument): Promise<UserDocument> {
    return user.save();
  }

  public async searchByName(
    escapedQuery: string,
    excludeUserId: string
  ): Promise<UserPublicProfile[]> {
    const users = await UserModel.find({
      name: { $regex: escapedQuery, $options: 'i' },
      _id: { $ne: new Types.ObjectId(excludeUserId) }
    })
      .select('name email')
      .lean();

    return users.map((user) => ({
      _id: user._id.toString(),
      name: user.name,
      email: user.email
    }));
  }

  public async areFriends(userId: string, friendId: string): Promise<boolean> {
    const match = await UserModel.exists({
      _id: userId,
      friends: friendId
    });
    return match !== null;
  }

  public async addMutualFriendship(
    firstUserId: string,
    secondUserId: string
  ): Promise<void> {
    await Promise.all([
      UserModel.findByIdAndUpdate(firstUserId, {
        $addToSet: { friends: new Types.ObjectId(secondUserId) }
      }),
      UserModel.findByIdAndUpdate(secondUserId, {
        $addToSet: { friends: new Types.ObjectId(firstUserId) }
      })
    ]);
  }

  public async removeMutualFriendship(
    firstUserId: string,
    secondUserId: string
  ): Promise<void> {
    await Promise.all([
      UserModel.findByIdAndUpdate(firstUserId, {
        $pull: { friends: new Types.ObjectId(secondUserId) }
      }),
      UserModel.findByIdAndUpdate(secondUserId, {
        $pull: { friends: new Types.ObjectId(firstUserId) }
      })
    ]);
  }

  public async findFriendsByUserId(userId: string): Promise<UserPublicProfile[]> {
    const user = await UserModel.findById(userId);
    if (!user) {
      return [];
    }

    const uniqueFriendIds = [
      ...new Set(user.friends.map((friendId) => friendId.toString()))
    ];

    if (uniqueFriendIds.length !== user.friends.length) {
      user.friends = uniqueFriendIds.map((id) => new Types.ObjectId(id));
      await user.save();
    }

    await user.populate('friends', 'name email');

    const populatedFriends: UserPublicProfile[] = [];
    for (const friend of user.friends as unknown[]) {
      if (isPopulatedFriendDoc(friend)) {
        populatedFriends.push({
          _id: friend._id.toString(),
          name: friend.name,
          email: friend.email
        });
      }
    }

    return populatedFriends;
  }
}

export const userRepository = new UserRepository();
