import { proxyAuthJson } from "@/lib/auth-response";

export async function POST(request: Request) {
  return proxyAuthJson(request, "auth/select-role");
}
