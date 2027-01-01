"use client";

import { useState, type FormEvent } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { Notice } from "@/components/notice";
import { UserAvatar } from "@/components/ui/user-avatar";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { COMMENT_MAX_LENGTH, SOCIAL_PAGE_SIZE, type Paged, type SocialComment } from "@/lib/social";

type PostCommentsProps = {
  postId: number;
  onCountChanged?: () => void;
};

// CreateCommentDto: { content: string }
export function PostComments({ postId, onCountChanged }: PostCommentsProps) {
  const [page, setPage] = useState(1);
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = proxyPath(`social/posts/${postId}/comments?page=${page}&pageSize=${SOCIAL_PAGE_SIZE}`);
  const { data, isLoading } = useSWR<Paged<SocialComment>>(key, apiFetcher);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!content.trim()) return;
    setIsSubmitting(true);
    try {
      await apiMutate(`social/posts/${postId}/comments`, { content });
      setContent("");
      await globalMutate(key);
      onCountChanged?.();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function deleteComment(comment: SocialComment) {
    if (!window.confirm("این نظر حذف شود؟")) return;
    try {
      await apiMutate(`social/comments/${comment.id}`, undefined, "DELETE");
      await globalMutate(key);
      onCountChanged?.();
    } catch (caught) {
      window.alert(errorMessage(caught));
    }
  }

  const comments = data?.items ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.totalCount / Math.max(1, data.pageSize))) : 1;

  return (
    <div className="post-comments">
      {isLoading ? <p className="muted small">در حال دریافت نظرات…</p> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <ul className="comment-list">
        {comments.map((comment) => (
          <li key={comment.id} className="comment-row">
            <UserAvatar src={comment.author.avatarUrl} name={comment.author.displayName ?? comment.author.username} size={28} />
            <div className="comment-body">
              <span className="comment-author">
                {comment.author.displayName ?? comment.author.username ?? `بازیکن ${comment.author.profileId}`}
              </span>
              <p>{comment.content}</p>
              <time className="muted small" dateTime={comment.createdAt}>
                {new Date(comment.createdAt).toLocaleDateString("fa-IR")}
              </time>
            </div>
            {comment.author.profileId === comment.author.profileId && comment.author.username !== undefined ? (
              <button type="button" className="btn btn-ghost" onClick={() => deleteComment(comment)}>
                حذف
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      {totalPages > 1 ? (
        <div className="pager">
          <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            قبلی
          </button>
          <span className="muted small">صفحه {data?.page ?? page} از {totalPages}</span>
          <button type="button" className="btn btn-ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            بعدی
          </button>
        </div>
      ) : null}

      <form className="comment-form" onSubmit={handleSubmit}>
        <textarea
          value={content}
          rows={2}
          maxLength={COMMENT_MAX_LENGTH}
          onChange={(e) => setContent(e.target.value)}
          placeholder="نظر خود را بنویسید…"
          required
        />
        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? "…" : "ثبت نظر"}
        </button>
      </form>
    </div>
  );
}
