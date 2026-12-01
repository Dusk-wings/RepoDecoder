import { proxyBackendRequest } from "@/lib/backend-api";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ chatId: string }> },
) {
  const { chatId } = await params;

  return proxyBackendRequest(
    `/chat-room/chat-name/${encodeURIComponent(chatId)}`,
    {
      method: "GET",
      signal: request.signal,
    },
  );
}
