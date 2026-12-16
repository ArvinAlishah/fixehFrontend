import { redirect } from "next/navigation";
import { forwardToApi } from "./api";
import { readApiError } from "./errors";
import { OWNER_ROLE } from "./owner";
import { getSessionToken } from "./session";
import type { RentalOwner } from "./types";

export type OwnerGate =
  | { kind: "owner" }
  | { kind: "switch-role" }
  | { kind: "apply" }
  | { kind: "pending"; profile: RentalOwner };

type RolesResponse = { currentRole: string | null; roles: string[] };

const LOGIN_FOR_PANEL = "/login?next=/panel";

async function getWithToken(path: string, token: string): Promise<Response> {
  return forwardToApi(path, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
}

export async function resolveOwnerGate(): Promise<OwnerGate> {
  const token = await getSessionToken();
  if (!token) redirect(LOGIN_FOR_PANEL);

  const rolesResponse = await getWithToken("auth/roles", token);
  if (rolesResponse.status === 401) redirect(LOGIN_FOR_PANEL);
  if (!rolesResponse.ok) throw await readApiError(rolesResponse);

  const { currentRole, roles } = (await rolesResponse.json()) as RolesResponse;
  if (currentRole === OWNER_ROLE) return { kind: "owner" };
  if (roles.includes(OWNER_ROLE)) return { kind: "switch-role" };

  const profileResponse = await getWithToken("rental-owner/me", token);
  if (profileResponse.status === 404) return { kind: "apply" };
  if (!profileResponse.ok) throw await readApiError(profileResponse);

  return { kind: "pending", profile: (await profileResponse.json()) as RentalOwner };
}
