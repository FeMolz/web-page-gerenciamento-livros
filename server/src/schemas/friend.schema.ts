import { z } from 'zod';
import { objectIdSchema } from './common.schema.js';

export const searchUsersQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, 'Search query is required.')
    .max(100, 'Search query cannot exceed 100 characters.')
});

export const sendFriendRequestSchema = z.object({
  receiverId: objectIdSchema
});

export const friendIdParamSchema = z.object({
  friendId: objectIdSchema
});

export const requestIdParamSchema = z.object({
  requestId: objectIdSchema
});
