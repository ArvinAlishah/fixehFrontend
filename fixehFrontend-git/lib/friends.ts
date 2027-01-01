/** DTOs returned by FriendsController. Keep these fields aligned with FriendsDtos.cs. */
export type FriendDto = {
  playerProfileId: number;
  name: string;
  avatarUrl: string | null;
  skillLevel: number | null;
};

export type FriendRequestDto = {
  id: number;
  player: FriendDto;
  isIncoming: boolean;
};
