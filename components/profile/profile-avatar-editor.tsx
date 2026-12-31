"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { mutate } from "swr";
import { Notice } from "@/components/notice";
import { UserAvatar } from "@/components/ui/user-avatar";
import { AvatarCropModal, type AvatarCropResult } from "./avatar-crop-modal";
import { errorMessage, readApiError } from "@/lib/errors";
import { proxyPath } from "@/lib/fetcher";
import { versionAvatarUrl, type Profile } from "@/lib/profile";
import "./profile-avatar-editor.css";

const PROFILE_KEY = proxyPath("profile");
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

type AvatarResponse = {
  avatarUrl?: string | null;
  avatarUpdatedAt?: string | null;
  url?: string | null;
};

type ProfileAvatarEditorProps = {
  profile: Profile;
  avatarUrl: string | null;
  onAvatarChange: (url: string | null) => void;
};

async function syncAvatarCache(url: string | null, avatarUpdatedAt: string | null) {
  await mutate(
    PROFILE_KEY,
    (current: Profile | undefined) => (current ? { ...current, avatarUrl: url, avatarUpdatedAt } : current),
    { revalidate: true },
  );
}

function CameraGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.2-1.8h5.4L15.9 6h1.6A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z" />
      <circle cx="12" cy="12.5" r="3.2" />
    </svg>
  );
}

export function ProfileAvatarEditor({ profile, avatarUrl, onAvatarChange }: ProfileAvatarEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const displayName = `${profile.name ?? ""} ${profile.lastName ?? ""}`.trim();

  const openPicker = () => {
    if (busy) return;
    inputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setNotice({ tone: "error", text: "فقط تصاویر JPG، PNG یا WebP مجاز است." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setNotice({ tone: "error", text: "حجم تصویر نباید بیشتر از ۵ مگابایت باشد." });
      return;
    }
    setNotice(null);
    setSelectedFile(file);
    setCropOpen(true);
  };

  const closeCrop = () => {
    setCropOpen(false);
    setSelectedFile(null);
  };

  const handleConfirm = async ({ blob, fileName }: AvatarCropResult) => {
    setNotice(null);
    const body = new FormData();
    body.set("file", blob, fileName);
    const response = await fetch("/api/profile/avatar", { method: "POST", body });
    if (!response.ok) throw await readApiError(response);
    const data = (await response.json()) as AvatarResponse;
    const rawUrl = data.avatarUrl ?? data.url ?? null;
    if (!rawUrl) throw new Error("آدرس تصویر از سرور دریافت نشد.");
    const updatedAt = data.avatarUpdatedAt ?? new Date().toISOString();
    const nextUrl = versionAvatarUrl(rawUrl, updatedAt);
    await syncAvatarCache(nextUrl, updatedAt);
    onAvatarChange(nextUrl);
    setCropOpen(false);
    setSelectedFile(null);
    setNotice({ tone: "success", text: "تصویر پروفایل ذخیره شد." });
  };

  const handleRemove = async () => {
    if (!avatarUrl || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/profile/avatar", { method: "DELETE" });
      if (!response.ok) throw await readApiError(response);
      const data = (await response.json().catch(() => ({}))) as AvatarResponse;
      const updatedAt = data.avatarUpdatedAt ?? new Date().toISOString();
      await syncAvatarCache(null, updatedAt);
      onAvatarChange(null);
      setNotice({ tone: "success", text: "تصویر پروفایل حذف شد." });
    } catch (error) {
      setNotice({ tone: "error", text: errorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="avatar" className="profile-avatar" aria-labelledby="profile-avatar-title">
      <div className="profile-avatar-visual">
        <UserAvatar
          src={avatarUrl}
          name={displayName}
          size={112}
          alt={displayName ? `تصویر پروفایل ${displayName}` : "تصویر پروفایل"}
        />
        <button
          type="button"
          className="profile-avatar-overlay"
          onClick={openPicker}
          aria-label="تغییر تصویر پروفایل"
          disabled={busy}
        >
          <CameraGlyph />
        </button>
      </div>

      <div className="profile-avatar-copy">
        <h3 id="profile-avatar-title" className="profile-avatar-title">تصویر پروفایل</h3>
        <p className="profile-avatar-help">
          تصویر را انتخاب کنید، محدوده برش را تنظیم کنید و خروجی مربعی ۵۱۲×۵۱۲ ذخیره می‌شود.
        </p>
        <div className="profile-avatar-actions">
          <button type="button" className="profile-avatar-btn" onClick={openPicker} disabled={busy}>
            {busy ? "در حال ذخیره…" : avatarUrl ? "تغییر تصویر پروفایل" : "افزودن تصویر پروفایل"}
          </button>
          {avatarUrl ? (
            <button
              type="button"
              className="profile-avatar-remove"
              onClick={handleRemove}
              disabled={busy}
            >
              حذف تصویر
            </button>
          ) : null}
        </div>
        {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={handleFileChange}
        tabIndex={-1}
        aria-label="انتخاب تصویر پروفایل"
      />

      <AvatarCropModal
        open={cropOpen}
        file={selectedFile}
        onClose={closeCrop}
        onConfirm={handleConfirm}
      />
    </section>
  );
}
