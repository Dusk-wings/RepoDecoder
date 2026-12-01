import { proxyBackendRequest } from "@/lib/backend-api";

export async function GET(request: Request) {
  return proxyBackendRequest("/workflow/public-repos", {
    method: "GET",
    signal: request.signal,
  });
}
