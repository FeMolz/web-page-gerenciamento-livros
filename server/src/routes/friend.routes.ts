import { Router } from 'express';
import { friendController } from '../controllers/friend.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import {
  friendIdParamSchema,
  requestIdParamSchema,
  searchUsersQuerySchema,
  sendFriendRequestSchema
} from '../schemas/friend.schema.js';

const router = Router();

router.use(authMiddleware);

router.get(
  '/search',
  validateRequest({ query: searchUsersQuerySchema }),
  friendController.searchUsers
);

router.get('/requests', friendController.getPendingRequests);

router.post(
  '/requests',
  validateRequest({ body: sendFriendRequestSchema }),
  friendController.sendFriendRequest
);

router.patch(
  '/requests/:requestId/accept',
  validateRequest({ params: requestIdParamSchema }),
  friendController.acceptFriendRequest
);

router.patch(
  '/requests/:requestId/reject',
  validateRequest({ params: requestIdParamSchema }),
  friendController.rejectFriendRequest
);

router.get('/', friendController.getFriends);

router.get(
  '/:friendId/books',
  validateRequest({ params: friendIdParamSchema }),
  friendController.getFriendBooks
);

router.delete(
  '/:friendId',
  validateRequest({ params: friendIdParamSchema }),
  friendController.removeFriend
);

export default router;
