"use client";

import { useState } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { Notice } from "@/components/notice";
import { UserAvatar } from "@/components/ui/user-avatar";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { SOCIAL_PAGE_SIZE, type Paged, type SocialPost } from "@/lib/social";
import { PostComments } from "@/components/social/post-comments";

type PostFeedProps = {
  profileId: number;
};

export function PostFeed({ profileId }: PostFeedProps) {
  const [page, setPage] = useState(1);
  const [openCommentsPostId, setOpenCommentsPostId] = useState<number | null>(null);
  const key = proxyPath(`social/profiles/${profileId}/posts?page=${page}&pageSize=${SOCIAL_PAGE_SIZE}`);
  const { data, error, isLoading } = useSWR<Paged<SocialPost>>(key, apiFetcher);

  if (isLoading) return <p className="muted">در حال دریافت پست‌ها…</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data) return null;

  const posts = data.items ?? [];
  if (posts.length === 0 && page === 1) {
    return <p className="muted">هنوز پستی منتشر نشده است.</p>;
  }

  const totalPages = Math.max(1, Math.ceil(data.totalCount / Math.max(1, data.pageSize)));

  function refreshThisPage() {
    void globalMutate(key);
  }

  async function toggleLike(post: SocialPost) {
    const method = post.isLiked ? "DELETE" : "PUT";
    // لایک idempotent است (PUT/DELETE)؛ خطاها فقط پیام می‌دهند و شمارش از سرور تازه می‌شود
    try {
      await apiMutate(`social/posts/${post.id}/like`, undefined, method);
      refreshThisPage();
    } catch (caught) {
      window.alert(errorMessage(caught));
      refreshThisPage();
    }
  }

  async function deletePost(post: SocialPost) {
    if (!window.confirm("این پست حذف شود؟")) return;
    try {
      await apiMutate(`social/posts/${post.id}`, undefined, "DELETE");
      refreshThisPage();
    } catch (caught) {
      window.alert(errorMessage(caught));
    }
  }

  return (
    <div className="stack-md">
      {posts.length === 0 ? <p className="muted">پست دیگری نیست.</p> : null}
      {posts.map((post) => (
        <article key={post.id} className="card social-post">
          <header className="social-post-head">
            <UserAvatar src={post.author.avatarUrl} name={post.author.displayName ?? post.author.username} size={40} />
            <div>
              <span className="social-post-author">
                {post.author.displayName ?? post.author.username ?? `بازیکن ${post.author.profileId}`}
              </span>
              <time className="muted small" dateTime={post.createdAt}>
                {new Date(post.createdAt).toLocaleDateString("fa-IR")}
              </time>
            </div>
          </header>

          {post.caption ? <p className="social-post-caption">{post.caption}</p> : null}
          {post.mediaType === 1 && post.mediaUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.mediaUrl} alt={post.caption ?? "تصویر پست"} className="social-post-image" />
          ) : null}

          <footer className="social-post-actions">
            <button
              type="button"
              className={post.isLiked ? "btn btn-ghost liked" : "btn btn-ghost"}
              onClick={() => toggleLike(post)}
            >
              {post.isLiked ? "پسندیدم" : "پسندیدن"} ({post.likeCount})
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setOpenCommentsPostId((current) => (current === post.id ? null : post.id))}
            >
              نظرات ({post.commentCount})
            </button>
            {post.author.profileId === profileId ? (
              <button type="button" className="btn btn-ghost" onClick={() => deletePost(post)}>
                حذف
              </button>
            ) : null}
          </footer>

          {openCommentsPostId === post.id ? (
            <PostComments postId={post.id} onCountChanged={refreshThisPage} />
          ) : null}
        </article>
      ))}

      {totalPages > 1 ? (
        <div className="pager">
          <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            قبلی
          </button>
          <span className="muted small">صفحه {data.page} از {totalPages}</span>
          <button type="button" className="btn btn-ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            بعدی
          </button>
        </div>
      ) : null}
    </div>
  );
}
