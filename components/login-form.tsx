"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Notice } from "./notice";
import { errorMessage, readApiError } from "@/lib/errors";
import { safeNextPath } from "@/lib/navigation";
import { roleLabel } from "@/lib/labels";
import type { AuthClientResponse } from "@/lib/types";

type LoginFormProps = { nextPath: string };

type PendingRoleSelection = { ticket: string; roles: string[] };

async function postAuth(url: string, body: unknown): Promise<AuthClientResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await readApiError(response);
  return (await response.json()) as AuthClientResponse;
}

export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter();
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [pendingRoles, setPendingRoles] = useState<PendingRoleSelection | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function finishSignIn() {
    router.replace(safeNextPath(nextPath));
    router.refresh();
  }

  async function handleCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const result = await postAuth("/api/auth/login", { mobile, password });
      if (result.requiresRoleSelection && result.ticket) {
        setPendingRoles({ ticket: result.ticket, roles: result.roles });
        setIsSubmitting(false);
        return;
      }
      finishSignIn();
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSubmitting(false);
    }
  }

  async function handleRoleSelection(role: string) {
    if (!pendingRoles) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await postAuth("/api/auth/select-role", { ticket: pendingRoles.ticket, role });
      finishSignIn();
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSubmitting(false);
    }
  }

  if (pendingRoles) {
    return (
      <div className="form-stack">
        <div className="stack-sm">
          <h2 className="h4">نقش کاربری خود را انتخاب کنید</h2>
          <p className="muted small">حساب شما چند نقش دارد. با کدام نقش وارد شوید؟</p>
        </div>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <div className="stack-sm">
          {pendingRoles.roles.map((role) => (
            <button
              key={role}
              type="button"
              className="btn btn-ghost btn-block"
              disabled={isSubmitting}
              onClick={() => handleRoleSelection(role)}
            >
              ورود با نقش {roleLabel(role)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-block"
          disabled={isSubmitting}
          onClick={() => {
            setPendingRoles(null);
            setError(null);
          }}
        >
          بازگشت
        </button>
      </div>
    );
  }

  return (
    <form className="form-stack" onSubmit={handleCredentials}>
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="field">
        <label htmlFor="login-mobile">شماره موبایل</label>
        <input
          id="login-mobile"
          name="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="username"
          dir="ltr"
          placeholder="09123456789"
          pattern="09[0-9]{9}"
          required
          value={mobile}
          onChange={(event) => setMobile(event.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="login-password">رمز عبور</label>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={isSubmitting}>
        {isSubmitting ? "در حال ورود…" : "ورود"}
      </button>
    </form>
  );
}
