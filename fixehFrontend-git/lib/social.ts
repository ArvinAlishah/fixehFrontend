// انواع و برچسب‌های اجتماعی؛ نام فیلدها عیناً طبق PadelClub/Docs/openapi.json (کامیت 677fd42) است
// مبدأ قرارداد: Controllers/SocialController.cs و schemas بخش components

export const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,30}$/;
export const USERNAME_MAX_LENGTH = 30;
export const POST_CAPTION_MAX_LENGTH = 2200;
export const COMMENT_MAX_LENGTH = 1000;

// PostMediaType روی سرور عددی است: 0 = بدون رسانه، 1 = تصویر
export const POST_MEDIA_TYPE_NONE = 0 as const;
export const POST_MEDIA_TYPE_IMAGE = 1 as const;

export type SocialAuthor = {
  profileId: number;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

export type SocialPost = {
  id: number;
  author: SocialAuthor;
  caption: string | null;
  mediaUrl: string | null;
  mediaType: 0 | 1;
  createdAt: string;
  updatedAt: string;
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
};

export type SocialComment = {
  id: number;
  postId: number;
  author: SocialAuthor;
  content: string | null;
  createdAt: string;
  updatedAt: string;
};

// PublicProfileDto — پاسخ GET social/profiles/{id} و GET social/me
export type SocialProfile = {
  profileId: number;
  username: string | null;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  isPrivate: boolean;
  isFollowing: boolean;
  isFollowedBy: boolean;
  joinedAt: string | null;
  followersCount: number | null;
  followingCount: number | null;
  postsCount: number | null;
};

// FollowStatusDto — پاسخ GET social/profiles/{id}/follow/status
export type FollowStatus = {
  isFollowing: boolean;
  hasPendingRequest: boolean;
};

// FolloweeDto — آیتم فهرست فالوئرها/فالووشده‌ها
export type Followee = {
  profileId: number;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  followedAt: string;
};

// UpdatePrivacyResultDto — پاسخ PUT social/me/privacy
export type UpdatePrivacyResult = {
  profileId: number;
  isPrivate: boolean;
};

// PostCountDto — پاسخ GET social/profiles/{id}/posts/count
export type PostCount = {
  profileId: number;
  count: number;
};

export type Paged<T> = {
  items: T[] | null;
  page: number;
  pageSize: number;
  totalCount: number;
};

// اندازه‌ی صفحه سمت کلاینت ثابت است؛ سقف واقعی را سرور تعیین می‌کند
export const SOCIAL_PAGE_SIZE = 10;

export function socialPostsPath(profileId: number, page: number): string {
  return `social/profiles/${profileId}/posts?page=${page}&pageSize=${SOCIAL_PAGE_SIZE}`;
}

export function socialCommentsPath(postId: number, page: number): string {
  return `social/posts/${postId}/comments?page=${page}&pageSize=${SOCIAL_PAGE_SIZE}`;
}

export function socialFollowersPath(profileId: number, page: number): string {
  return `social/profiles/${profileId}/followers?page=${page}&pageSize=${SOCIAL_PAGE_SIZE}`;
}

export function socialFollowingPath(profileId: number, page: number): string {
  return `social/profiles/${profileId}/following?page=${page}&pageSize=${SOCIAL_PAGE_SIZE}`;
}
