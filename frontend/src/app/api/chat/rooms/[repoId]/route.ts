import { proxyBackendRequest } from "@/lib/backend-api";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ repoId: string }> },
) {
  const { repoId } = await params;

  return proxyBackendRequest(
    `/chat-room/load/${encodeURIComponent(repoId)}`,
    {
      method: "GET",
      signal: request.signal,
    },
  );
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ repoId: string }> },
) {
  const { repoId: chatId } = await params;

  return proxyBackendRequest(
    `/chat-room/delete/${encodeURIComponent(chatId)}`,
    {
      method: "DELETE",
      signal: request.signal,
    },
  );
}
