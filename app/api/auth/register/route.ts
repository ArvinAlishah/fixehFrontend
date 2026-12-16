import { forwardToApi } from "@/lib/api";
import { toAuthClientResponse } from "@/lib/auth-response";

export async function POST(request: Request) {
  const formData = await request.formData();
  const upstream = await forwardToApi("auth/register", {
    method: "POST",
    headers: { Accept: "application/json" },
    body: formData,
    cache: "no-store",
  });
  return toAuthClientResponse(upstream);
}
