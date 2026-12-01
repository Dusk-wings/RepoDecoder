import { Suspense } from "react";
import ChatPage from "@/components/chat/chat-page";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";

async function ChatConversation({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = await params;
  return <ChatPage initialChatId={chatId} />;
}

function ChatConversationFallback() {
  return (
    <SidebarInset className="min-h-0 overflow-hidden">
      <header className="flex h-16 shrink-0 items-center border-b px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <SidebarTrigger aria-label="Toggle conversation sidebar" />
          <p className="truncate px-2 text-sm font-medium leading-5">
            A helpful guide to your codebase
          </p>
        </div>
      </header>
      <div
        role="status"
        className="flex min-h-0 flex-1 items-center justify-center text-sm text-muted-foreground"
      >
        Loading conversation…
      </div>
      <div className="shrink-0 px-4 pb-5 pt-3 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="min-h-12 rounded-2xl border bg-card p-2 shadow-sm" />
          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            Welcome to Repo Decoder. We're loading your repository—this may take a moment.
          </p>
        </div>
      </div>
    </SidebarInset>
  );
}

export default function ChatConversationPage({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  return (
    <Suspense fallback={<ChatConversationFallback />}>
      <ChatConversation params={params} />
    </Suspense>
  );
}
