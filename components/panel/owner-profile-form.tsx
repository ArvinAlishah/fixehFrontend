"use client";

import { useState, type FormEvent } from "react";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";
import { useOwnerProfile } from "@/lib/owner-hooks";
import type { RentalOwner } from "@/lib/types";

export function OwnerProfileForm() {
  const { data: profile, error, isLoading, mutate } = useOwnerProfile();

  if (isLoading) return <p className="muted" role="status">در حال دریافت اطلاعات…</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!profile) return null;

  return <ProfileDetails key={profile.id} profile={profile} onSaved={() => mutate().then(() => undefined)} />;
}

type ProfileDetailsProps = {
  profile: RentalOwner;
  onSaved: () => Promise<void>;
};

function ProfileDetails({ profile, onSaved }: ProfileDetailsProps) {
  const [businessName, setBusinessName] = useState(profile.businessName);
  const [contactNumber, setContactNumber] = useState(profile.contactNumber);
  const [description, setDescription] = useState(profile.description ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    try {
      await apiMutate("rental-owner/me", {
        businessName: businessName.trim(),
        contactNumber: contactNumber.trim(),
        description: description.trim() || null,
      }, "PUT");
      await onSaved();
      setFeedback({ tone: "success", text: "اطلاعات حساب ذخیره شد." });
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="stack">
      <dl className="facts panel">
        <div>
          <dt>وضعیت حساب</dt>
          <dd>
            <span className={`badge badge-${profile.isVerified ? "success" : "warning"}`}>
              {profile.isVerified ? "تأیید شده" : "در انتظار تأیید"}
            </span>
          </dd>
        </div>
        <div>
          <dt>باشگاه</dt>
          <dd>{profile.clubName ?? "ثبت نشده"}</dd>
        </div>
      </dl>

      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}

      <form className="panel form-stack" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="owner-business-name">نام کسب‌وکار</label>
          <input
            id="owner-business-name"
            required
            maxLength={200}
            value={businessName}
            onChange={(event) => setBusinessName(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="owner-contact-number">شماره تماس</label>
          <input
            id="owner-contact-number"
            type="tel"
            dir="ltr"
            required
            maxLength={20}
            value={contactNumber}
            onChange={(event) => setContactNumber(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="owner-description">توضیحات</label>
          <textarea
            id="owner-description"
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>

        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving ? "در حال ذخیره…" : "ذخیره تغییرات"}
          </button>
        </div>
      </form>
    </div>
  );
}
