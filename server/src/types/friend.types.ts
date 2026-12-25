export const FRIEND_REQUEST_STATUSES = [
  'pending',
  'accepted',
  'rejected'
] as const;

export type FriendRequestStatus = (typeof FRIEND_REQUEST_STATUSES)[number];
