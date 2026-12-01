import { proxyBackendRequest } from "@/lib/backend-api";

export async function GET(
  request: Request,
  {
    params,
  }: { params: Promise<{ repoId: string; what: string; page: string }> },
) {
  const { repoId, what, page: pageParam } = await params;
  const page = Number(pageParam);

  if (
    (what !== "pinned" && what !== "un-pinned") ||
    !Number.isInteger(page) ||
    page < 2
  ) {
    return Response.json({ detail: "Invalid chat pagination request." }, { status: 400 });
  }

  return proxyBackendRequest(
    `/chat-room/load-more/${what}/${encodeURIComponent(repoId)}/${page}`,
    {
      method: "GET",
      signal: request.signal,
    },
  );
}
