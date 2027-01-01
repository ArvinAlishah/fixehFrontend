"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { POST_CAPTION_MAX_LENGTH, type SocialPost } from "@/lib/social";

type PostComposerProps = {
  onCreated: (post: SocialPost) => void;
};

// CreatePostDto با multipart/form-data ارسال می‌شود (FromForm در SocialController)
export function PostComposer({ onCreated }: PostComposerProps) {
  const [caption, setCaption] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!caption.trim() && !file) {
      setError("متن یا تصویر پست لازم است.");
      return;
    }
    setIsSubmitting(true);
    try {
      const form = new FormData();
      form.append("caption", caption);
      if (file) form.append("image", file);
      const response = await fetch("/api/proxy/social/posts", { method: "POST", body: form });
      if (!response.ok) {
        const { readApiError } = await import("@/lib/errors");
        throw await readApiError(response);
      }
      const created = (await response.json()) as SocialPost;
      setCaption("");
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      onCreated(created);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="card post-composer" onSubmit={handleSubmit}>
      <h3>پست جدید</h3>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <textarea
        value={caption}
        maxLength={POST_CAPTION_MAX_LENGTH}
        onChange={(e) => setCaption(e.target.value)}
        placeholder="متن پست…"
        rows={3}
      />
      <input ref={inputRef} type="file" accept="image/*" onChange={onFileChange} />
      <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
        {isSubmitting ? "در حال انتشار…" : "انتشار"}
      </button>
    </form>
  );
}
