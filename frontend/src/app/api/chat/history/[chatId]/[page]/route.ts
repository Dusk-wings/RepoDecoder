import { proxyBackendRequest } from "@/lib/backend-api";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ chatId: string; page: string }> },
) {
  const { chatId, page: pageParam } = await params;
  const page = Number(pageParam);

  if (!Number.isInteger(page) || page < 1) {
    return Response.json({ detail: "Invalid conversation page." }, { status: 400 });
  }

  return proxyBackendRequest(
    `/chat/load/${encodeURIComponent(chatId)}/${page}`,
    {
      method: "GET",
      signal: request.signal,
    },
  );
}
