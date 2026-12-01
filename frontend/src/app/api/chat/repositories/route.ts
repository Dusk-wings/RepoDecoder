import { proxyBackendRequest } from "@/lib/backend-api";

export async function GET(request: Request) {
  return proxyBackendRequest("/workflow/user-repos", {
    method: "GET",
    signal: request.signal,
  });
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ detail: "Invalid JSON request body." }, { status: 400 });
  }

  return proxyBackendRequest("/workflow/add-repo-user", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: request.signal,
  });
}
