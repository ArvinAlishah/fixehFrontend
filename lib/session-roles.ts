import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { forwardToApi } from "./api";
import { readApiError } from "./errors";
import { getSessionToken } from "./session";

export type SessionRoles = {
  token: string;
  currentRole: string | null;
  roles: string[];
};

type RolesPayload = { currentRole?: unknown; roles?: unknown };

// در طول یک درخواست/ناوبری، auth/roles فقط یک بار از بک‌اند خوانده می‌شود و بین گیت‌ها به اشتراک می‌گذارد.
const loadSessionRoles = cache(async (): Promise<SessionRoles | null> => {
  const token = await getSessionToken();
  if (!token) return null;

  const response = await forwardToApi("auth/roles", {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (response.status === 401) return null;
  if (!response.ok) throw await readApiError(response);

  const payload = (await response.json().catch(() => null)) as RolesPayload | null;
  const currentRole = typeof payload?.currentRole === "string" ? payload.currentRole : null;
  const roles = Array.isArray(payload?.roles)
    ? payload.roles.filter((role): role is string => typeof role === "string")
    : [];
  return { token, currentRole, roles };
});

export async function requireSessionRoles(loginPath: string): Promise<SessionRoles> {
  const sessionRoles = await loadSessionRoles();
  if (!sessionRoles) redirect(loginPath);
  return sessionRoles;
}
