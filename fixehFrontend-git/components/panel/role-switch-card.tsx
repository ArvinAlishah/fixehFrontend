"use client";

import { useState } from "react";
import { Notice } from "@/components/notice";
import { errorMessage, readApiError } from "@/lib/errors";
import { roleLabel } from "@/lib/labels";
import { roleHomePath } from "@/lib/navigation";
import { OWNER_ROLE } from "@/lib/owner";

const DEFAULT_DESCRIPTION = "حساب شما نقش اجاره‌دهنده دارد. برای ورود به پنل باشگاه، به این نقش جابه‌جا شوید.";

type RoleSwitchCardProps = {
  role?: string;
  description?: string;
};

export function RoleSwitchCard({ role = OWNER_ROLE, description = DEFAULT_DESCRIPTION }: RoleSwitchCardProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchRole = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/switch-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (response.status === 401) {
        const current = window.location.pathname + window.location.search;
        window.location.assign(`/login?next=${encodeURIComponent(current)}`);
        return;
      }
      if (!response.ok) throw await readApiError(response);
      const destination = roleHomePath(role);
      if (destination !== "/") window.location.assign(destination);
      else window.location.reload();
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="panel form-stack">
      <p className="muted">{description}</p>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <button type="button" className="btn btn-primary btn-block" onClick={switchRole} disabled={isSubmitting}>
        {isSubmitting ? "در حال انتقال…" : `ورود با نقش «${roleLabel(role)}»`}
      </button>
    </div>
  );
}
