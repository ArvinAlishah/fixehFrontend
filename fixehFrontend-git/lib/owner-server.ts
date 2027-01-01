import "server-only";
import { redirect } from "next/navigation";
import { ADMIN_ROLES } from "./admin";
import { forwardToApi } from "./api";
import { readApiError } from "./errors";
import { OWNER_ROLE } from "./owner";
import { requireSessionRoles } from "./session-roles";
import type { RentalOwner } from "./types";

export type OwnerGate =
  | { kind: "owner" }
  | { kind: "switch-role" }
  | { kind: "apply" }
  | { kind: "pending"; profile: RentalOwner };

const LOGIN_FOR_PANEL = "/login?next=/panel";

async function getWithToken(path: string, token: string): Promise<Response> {
  return forwardToApi(path, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

export async function resolveOwnerGate(): Promise<OwnerGate> {
  const { token, currentRole, roles } = await requireSessionRoles(LOGIN_FOR_PANEL);
  if (currentRole === OWNER_ROLE) return { kind: "owner" };
  if (roles.includes(OWNER_ROLE)) return { kind: "switch-role" };
  if (currentRole && ADMIN_ROLES.includes(currentRole)) redirect("/admin");

  const profileResponse = await getWithToken("rental-owner/me", token);
  if (profileResponse.status === 404) return { kind: "apply" };
  if (!profileResponse.ok) throw await readApiError(profileResponse);

  return { kind: "pending", profile: (await profileResponse.json()) as RentalOwner };
}
