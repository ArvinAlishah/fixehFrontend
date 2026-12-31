"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";

export function OwnerApplyForm() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await apiMutate("rental-owner/apply", {
        businessName: businessName.trim(),
        contactNumber: contactNumber.trim(),
        description: description.trim() || null,
      });
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSubmitting(false);
    }
  };

  return (
    <form className="panel form-stack" onSubmit={handleSubmit}>
      <p className="muted">برای مدیریت زمین‌ها و رزروهای باشگاه، اطلاعات کسب‌وکار خود را ثبت کنید. پس از بررسی مدیریت، پنل برای شما فعال می‌شود.</p>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="field">
        <label htmlFor="apply-business-name">نام کسب‌وکار</label>
        <input
          id="apply-business-name"
          required
          maxLength={200}
          value={businessName}
          onChange={(event) => setBusinessName(event.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="apply-contact-number">شماره تماس</label>
        <input
          id="apply-contact-number"
          type="tel"
          dir="ltr"
          required
          maxLength={20}
          value={contactNumber}
          onChange={(event) => setContactNumber(event.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="apply-description">توضیحات (اختیاری)</label>
        <textarea
          id="apply-description"
          maxLength={2000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>

      <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
        {isSubmitting ? "در حال ثبت…" : "ثبت درخواست"}
      </button>
    </form>
  );
}
