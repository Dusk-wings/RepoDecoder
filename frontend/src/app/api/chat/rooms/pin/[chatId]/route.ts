import { proxyBackendRequest } from "@/lib/backend-api";

async function updateChatPin(
  request: Request,
  chatId: string,
  method: "POST" | "DELETE",
) {
  return proxyBackendRequest(`/chat-room/pin/${encodeURIComponent(chatId)}`, {
    method,
    signal: request.signal,
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ chatId: string }> },
) {
  const { chatId } = await params;
  return updateChatPin(request, chatId, "POST");
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ chatId: string }> },
) {
  const { chatId } = await params;
  return updateChatPin(request, chatId, "DELETE");
}
