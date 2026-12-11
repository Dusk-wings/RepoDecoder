"use client";

import type {
  KeyboardEventHandler,
  RefObject,
  SubmitEventHandler,
} from "react";
import { useEffect } from "react";
import Link from "next/link";
import { ArrowUp, FileCode2, ServerCog, Sparkles, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ConversationMessages } from "@/components/chat/ConversationMessages";
import { RepositoryPicker } from "@/components/chat/RepositoryPicker";
import type {
  Conversation,
  FeedbackStatus,
  PublicRepository,
  Repository,
  RepositoryAssignmentSource,
} from "@/components/chat/types";
import type { ConversationHistory } from "@/store/chatSlice";

const suggestions = [
  {
    icon: Sparkles,
    title: "Explore this repo",
    description: "Learn more about this repository and its purpose.",
    prompt: "Explain what this repository is for and what is it's purpose?",
  },
  {
    icon: FileCode2,
    title: "Find key functionality",
    description: "Discover the main features or capabilities of this codebase.",
    prompt: "What are the main features or capabilities of this codebase?",
  },
  {
    icon: ServerCog,
    title: "Understand the tech",
    description:
      "Explore the frameworks, libraries, and languages used in this project.",
    prompt:
      "What programming languages, frameworks, and libraries does this project use, and what role does each play (for example, web front-end, back-end, mobile, data processing, testing, or tooling)?",
  },
];

type ChatConversationProps = {
  activeConversation: Conversation | undefined;
  activeHistory: ConversationHistory | undefined;
  activeId: string | null;
  onRetryHistory: () => void;
  onLoadOlder: (chatId: string) => void;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onRateMessage: (
    messageId: string,
    conversationId: string,
    currentRating: FeedbackStatus | undefined,
    requestedRating: Exclude<FeedbackStatus, "none">,
  ) => void;
};

type ChatRepositoryProps = {
  isAnonymous: boolean | null;
  isLoadingRepositories: boolean;
  repositories: Repository[];
  publicRepositories: PublicRepository[];
  isLoadingPublicRepositories: boolean;
  isAddingRepository: boolean;
  addingRepositorySource: RepositoryAssignmentSource | null;
  addingRepositoryUrl: string | null;
  repositoryUrl: string;
  repoError: string | null;
  onRepositoryUrlChange: (value: string) => void;
  onAssignRepository: (
    url: string,
    source: RepositoryAssignmentSource,
  ) => Promise<void>;
  canChatWithSelectedRepository: boolean;
  selectedRepository: Repository | undefined;
  repositoryPickerOpen: boolean;
  onRepositoryPickerOpenChange: (open: boolean) => void;
};

type ChatComposerProps = {
  isStreaming: boolean;
  apiError: string | null;
  draft: string;
  onDraftChange: (value: string) => void;
  onSubmitMessage: SubmitEventHandler<HTMLFormElement>;
  onComposerKeyDown: KeyboardEventHandler<HTMLTextAreaElement>;
  onCancelResponse: () => void;
};

type ChatMainPanelProps = {
  conversation: ChatConversationProps;
  repository: ChatRepositoryProps;
  composer: ChatComposerProps;
};

export function ChatMainPanel({
  conversation: {
    activeConversation,
    activeHistory,
    activeId,
    onRetryHistory: retryHistory,
    onLoadOlder: loadOlderConversationHistory,
    scrollContainerRef: messageScrollContainerRef,
    onRateMessage: updateMessageFeedback,
  },
  repository: {
    isAnonymous,
    isLoadingRepositories,
    repositories,
    publicRepositories,
    isLoadingPublicRepositories,
    isAddingRepository,
    addingRepositorySource,
    addingRepositoryUrl,
    repositoryUrl,
    repoError,
    onRepositoryUrlChange: setRepositoryUrl,
    onAssignRepository: addRepository,
    canChatWithSelectedRepository,
    selectedRepository,
    repositoryPickerOpen,
    onRepositoryPickerOpenChange: setRepositoryPickerOpen,
  },
  composer: {
    isStreaming,
    apiError,
    draft,
    onDraftChange: setDraft,
    onSubmitMessage: submitMessage,
    onComposerKeyDown: handleComposerKeyDown,
    onCancelResponse: cancelResponse,
  },
}: ChatMainPanelProps) {
  useEffect(() => {
    document.title = activeConversation?.title?.trim() || "RepoDecoder";
  }, [activeConversation?.title]);

  return (
    <>
      <SidebarInset className="min-h-0 overflow-hidden">
        <header className="flex h-16 shrink-0 items-center justify-between border-b px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <SidebarTrigger aria-label="Toggle conversation sidebar" />
            <div className="min-w-0">
              <p className="truncate px-2 text-sm font-medium leading-5">
                {activeConversation?.title ??
                  "A helpful guide to your codebase"}
              </p>
            </div>
          </div>
          {isAnonymous && (
            <div className="flex shrink-0 items-center gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/login">Log in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">Sign up</Link>
              </Button>
            </div>
          )}
        </header>

        <div className="flex min-h-0 flex-1 flex-col">
          {isLoadingRepositories || isAnonymous === null ? (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
              Loading your repositories…
            </div>
          ) : repositories.length === 0 ? (
            <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-4 py-8">
              <div className="my-auto w-full max-w-2xl rounded-xl border bg-card p-5 shadow-sm sm:p-7">
                <RepositoryPicker
                  publicRepositories={publicRepositories}
                  assignedRepositoryUrls={repositories.map(
                    (repository) => repository.url,
                  )}
                  isAnonymous={isAnonymous}
                  repositoryCount={repositories.length}
                  isLoading={isLoadingPublicRepositories}
                  isSaving={isAddingRepository}
                  addingRepositorySource={addingRepositorySource}
                  addingRepositoryUrl={addingRepositoryUrl}
                  repoUrl={repositoryUrl}
                  error={repoError}
                  onRepoUrlChange={setRepositoryUrl}
                  onAssign={addRepository}
                />
              </div>
            </div>
          ) : activeId &&
            !activeConversation?.messages.length &&
            (!activeHistory || activeHistory.status === "loading") ? (
            <div
              role="status"
              className="flex flex-1 items-center justify-center text-sm text-muted-foreground"
            >
              Loading conversation…
            </div>
          ) : activeId &&
            activeHistory?.status === "failed" &&
            !activeConversation?.messages.length ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
              <p role="alert" className="text-sm text-destructive">
                {activeHistory.error}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={retryHistory}
              >
                Retry loading chat
              </Button>
            </div>
          ) : activeConversation?.messages.length ? (
            <ConversationMessages
              conversation={activeConversation}
              activeId={activeId}
              historyHasMore={activeHistory?.hasMore ?? false}
              historyError={activeHistory?.error}
              isStreaming={isStreaming}
              isLoadingOlder={activeHistory?.status === "loading"}
              scrollContainerRef={messageScrollContainerRef}
              onLoadOlder={() => {
                if (activeId) void loadOlderConversationHistory(activeId);
              }}
              onRateMessage={updateMessageFeedback}
            />
          ) : (
            <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-4 py-10">
              <div className="my-auto w-full max-w-2xl">
                <div className="mx-auto mb-8 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Sparkles className="size-6" />
                </div>
                <h1 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">
                  Understand your codebase
                </h1>
                <p className="mx-auto mt-3 max-w-lg text-center text-sm leading-6 text-muted-foreground sm:text-base">
                  Ask a question, explore how things work, or find a place to
                  start. Your next conversation begins here.
                </p>
                {!canChatWithSelectedRepository && (
                  <p className="mt-4 text-center text-sm text-muted-foreground">
                    {selectedRepository
                      ? `${selectedRepository.name} is ${selectedRepository.status.toLowerCase()}. Chat will be available when processing finishes.`
                      : "Choose a completed repository to start chatting."}
                  </p>
                )}
                <div className="mt-8 grid gap-3 sm:grid-cols-3">
                  {suggestions.map(
                    ({ icon: Icon, title, prompt, description }) => (
                      <button
                        key={title}
                        onClick={() => setDraft(prompt)}
                        className="rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent"
                      >
                        <Icon className="mb-5 size-4 text-primary" />
                        <span className="block text-sm font-medium">
                          {title}
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                          {description}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="shrink-0 px-4 pb-5 pt-3 sm:px-6">
            <div className="mx-auto max-w-3xl">
              {apiError && (
                <p role="alert" className="mb-2 text-sm text-destructive">
                  {apiError}
                </p>
              )}
              {repoError && repositories.length > 0 && (
                <p role="alert" className="mb-2 text-sm text-destructive">
                  {repoError}
                </p>
              )}
              <form
                onSubmit={submitMessage}
                className="rounded-2xl border bg-card p-2 shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-ring/20 flex flex-col  sm:gap-2"
              >
                <Textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Ask anything about your codebase..."
                  aria-label="Message"
                  rows={1}
                  disabled={
                    isStreaming || (!activeId && !canChatWithSelectedRepository)
                  }
                  className="max-h-40 min-h-12 resize-none border-0 bg-transparent px-3 py-3 shadow-none focus-visible:ring-0"
                />
                <div className="flex items-center justify-between px-1 pb-1">
                  <span className="px-2 text-xs text-muted-foreground">
                    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans">
                      Enter
                    </kbd>{" "}
                    to send ·{" "}
                    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans">
                      Shift + Enter
                    </kbd>{" "}
                    for a new line
                  </span>
                  {isStreaming ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="destructive"
                      aria-label="Stop response"
                      onClick={cancelResponse}
                      className="size-9 rounded-xl"
                    >
                      <Square />
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      size="icon"
                      aria-label="Send message"
                      disabled={
                        !draft.trim() ||
                        (!activeId && !canChatWithSelectedRepository)
                      }
                      className="size-9 rounded-xl"
                    >
                      <ArrowUp />
                    </Button>
                  )}
                </div>
              </form>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">
                {isAnonymous
                  ? "Anonymous chats use a smaller model and limited context. Each question is handled without chat history. Sign in for larger models, more context, and history-aware chats."
                  : "Using a larger model and more repository context. Chat history is used to inform follow-up questions."}
              </p>
            </div>
          </div>
        </div>
      </SidebarInset>
      <Dialog
        open={repositoryPickerOpen}
        onOpenChange={setRepositoryPickerOpen}
      >
        <DialogContent className="flex h-[min(85dvh,48rem)] max-h-[calc(100dvh-2rem)] w-full max-w-4xl flex-col overflow-hidden sm:max-w-4xl">
          <RepositoryPicker
            publicRepositories={publicRepositories}
            assignedRepositoryUrls={repositories.map(
              (repository) => repository.url,
            )}
            isAnonymous={isAnonymous ?? false}
            repositoryCount={repositories.length}
            isLoading={isLoadingPublicRepositories}
            isSaving={isAddingRepository}
            addingRepositorySource={addingRepositorySource}
            addingRepositoryUrl={addingRepositoryUrl}
            repoUrl={repositoryUrl}
            error={repoError}
            onRepoUrlChange={setRepositoryUrl}
            onAssign={addRepository}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
