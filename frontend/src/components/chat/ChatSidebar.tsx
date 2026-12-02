"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { GithubLogoIcon } from "@phosphor-icons/react";
import { ChartNoAxesCombined, Plus } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import type { ChatRoomListType, Conversation } from "./types";
import type { AppDispatch, RootState } from "@/store";
import { ChatConversationGroup } from "./ChatConversationGroup";
import { ChatConversationRow } from "./ChatConversationRow";
import { fetchChatRooms, fetchMoreChatRooms } from "@/store/chatRoomsSlice";
import {
  selectRepositories,
  setRepositoryPickerOpen,
  setSelectedRepositoryId,
  deleteRepository,
} from "@/store/repositorySlice";
import { useChatRoomActions } from "./useChatRoomActions";
import { RepositorySelector } from "./RepositorySelector";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AccountProfile,
  type AccountProfileUser,
} from "@/components/account/AccountProfile";
import AppLogo from "../logo";
import { Spinner } from "../ui/spinner";

function updateChatUrl(chatId: string | null) {
  const path = chatId ? `/chat/${encodeURIComponent(chatId)}` : "/chat";
  if (window.location.pathname !== path) {
    window.history.pushState(null, "", path);
  }
}

export function ChatSidebar({
  accountProfile,
}: {
  accountProfile: AccountProfileUser | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [isNavigatingToEvaluation, startEvaluationNavigation] = useTransition();
  const { setOpenMobile } = useSidebar();
  const dispatch = useDispatch<AppDispatch>();
  const conversations = useSelector(
    (state: RootState) => state.chat.conversations,
  );
  const repositories = useSelector(selectRepositories);
  const selectedRepositoryId = useSelector(
    (state: RootState) => state.repositories.selectedId,
  );
  const repositoryStatus = useSelector(
    (state: RootState) => state.repositories.status,
  );
  const rooms = useSelector(
    (state: RootState) => state.chatRooms.byRepository[selectedRepositoryId],
  );
  const isStreaming = useSelector((state: RootState) =>
    state.chat.conversations.some((conversation) =>
      conversation.messages.some((message) => message.status === "streaming"),
    ),
  );
  const routeMatch = pathname.match(/^\/chat\/([^/]+)\/?$/);
  const activeId = routeMatch ? decodeURIComponent(routeMatch[1]) : null;
  const pendingChatActions = useSelector(
    (state: RootState) => state.chat.pendingChatActions,
  );
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const selectedRepository = repositories.find(
    (repository) => repository.id === selectedRepositoryId,
  );
  const {
    deleteConversation,
    isDeletingConversation,
    renameConversation,
    togglePin,
  } = useChatRoomActions({
    onError: setActionError,
    onDeleteActiveConversation: (chatId) => {
      if (activeId === chatId) updateChatUrl(null);
    },
  });
  const conversationsById = new Map(
    conversations.map((conversation) => [conversation.id, conversation]),
  );
  const belongsToSelectedRepository = (conversation: Conversation) =>
    conversation.repositoryId === selectedRepositoryId;
  const pinnedChatIds = rooms?.pinned ?? [];
  const recentChatIds = rooms?.unpinned ?? [];
  const pinnedConversations = pinnedChatIds.flatMap((chatId) => {
    const conversation = conversationsById.get(chatId);
    return conversation && belongsToSelectedRepository(conversation)
      ? [conversation]
      : [];
  });
  const recentConversations = recentChatIds.flatMap((chatId) => {
    const conversation = conversationsById.get(chatId);
    return conversation && belongsToSelectedRepository(conversation)
      ? [conversation]
      : [];
  });
  const listedChatIds = new Set([...pinnedChatIds, ...recentChatIds]);
  const locallyKnownRecentConversations = conversations.filter(
    (conversation) =>
      !conversation.pinned &&
      !listedChatIds.has(conversation.id) &&
      belongsToSelectedRepository(conversation),
  );
  recentConversations.unshift(...locallyKnownRecentConversations);
  const isLoadingChatRooms =
    repositoryStatus === "idle" ||
    repositoryStatus === "loading" ||
    rooms?.status === "loading" ||
    (selectedRepository?.status.toUpperCase() === "COMPLETED" &&
      (!rooms || rooms.status === "idle"));
  const pagination = rooms?.pagination;
  const hasMorePinned = Boolean(pagination?.hasMorePinned);
  const hasMoreRecent = Boolean(pagination?.hasMoreUnpinned);
  const isLoadingMorePinned = Boolean(rooms?.loadingMore.pinned);
  const isLoadingMoreRecent = Boolean(rooms?.loadingMore["un-pinned"]);

  useEffect(() => {
    if (
      !selectedRepositoryId ||
      selectedRepository?.status.toUpperCase() !== "COMPLETED" ||
      (rooms && rooms.status !== "idle")
    ) {
      return;
    }

    dispatch(fetchChatRooms(selectedRepositoryId))
      .unwrap()
      .catch((error: unknown) => {
        console.error("Unable to load chat rooms:", error);
        setActionError(
          error instanceof Error ? error.message : "Unable to load chat rooms.",
        );
      });
  }, [dispatch, rooms, selectedRepository, selectedRepositoryId]);

  const startNewChat = useCallback(() => {
    if (isStreaming) return;
    updateChatUrl(null);
    setOpenMobile(false);
  }, [isStreaming, setOpenMobile]);

  useEffect(() => {
    function handleShortcut(event: globalThis.KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;

      const key = event.key.toLowerCase();
      if (key === "k" && !event.shiftKey) {
        event.preventDefault();
        startNewChat();
      }
    }

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [startNewChat]);

  function selectConversation(id: string) {
    if (isStreaming) return;
    updateChatUrl(id);
    setOpenMobile(false);
  }

  function changeRepository(repositoryId: string) {
    dispatch(setSelectedRepositoryId(repositoryId));
    if (
      activeId &&
      conversations.find(({ id }) => id === activeId)?.repositoryId !==
        repositoryId
    ) {
      updateChatUrl(null);
    }
  }

  async function removeRepository(repositoryId: string) {
    await dispatch(deleteRepository(repositoryId)).unwrap();
    if (
      activeId &&
      conversations.find(({ id }) => id === activeId)?.repositoryId ===
        repositoryId
    ) {
      updateChatUrl(null);
    }
  }

  function loadMoreChatRooms(list: ChatRoomListType) {
    const pagination = rooms?.pagination;
    if (!selectedRepositoryId || !pagination) return;
    const pinned = list === "pinned";
    const hasMore = pinned
      ? pagination.hasMorePinned
      : pagination.hasMoreUnpinned;
    if (!hasMore || rooms.loadingMore[list]) return;

    const page = pinned
      ? pagination.pinnedPage + 1
      : pagination.unpinnedPage + 1;
    dispatch(
      fetchMoreChatRooms({ repositoryId: selectedRepositoryId, list, page }),
    )
      .unwrap()
      .catch((error: unknown) => {
        console.error(`Unable to load more ${list} chat rooms:`, error);
        setActionError(
          error instanceof Error ? error.message : "Unable to load more chats.",
        );
      });
  }

  function confirmDeleteConversation() {
    if (!deleteTarget) return;
    void deleteConversation(deleteTarget.id).then((deleted) => {
      if (deleted) setDeleteTarget(null);
    });
  }

  function askDeleteConversation(chatId: string) {
    const conversation = conversations.find(({ id }) => id === chatId);
    if (conversation) setDeleteTarget(conversation);
  }

  function retryLoadChatRooms() {
    if (!selectedRepositoryId) return;
    dispatch(fetchChatRooms(selectedRepositoryId))
      .unwrap()
      .catch((error: unknown) => {
        console.error("Unable to load chat rooms:", error);
        setActionError(
          error instanceof Error ? error.message : "Unable to load chat rooms.",
        );
      });
  }

  function renderConversation(conversation: Conversation) {
    return (
      <ChatConversationRow
        key={conversation.id}
        conversation={conversation}
        isActive={activeId === conversation.id}
        isPending={pendingChatActions[conversation.id]}
        onSelect={() => selectConversation(conversation.id)}
        onTogglePin={togglePin}
        onRename={renameConversation}
        onDelete={askDeleteConversation}
      />
    );
  }

  return (
    <>
      <Sidebar collapsible="offcanvas">
        <SidebarHeader className="gap-3 p-2">
          <div className="py-2">
            <AppLogo place="left" />
          </div>
          <Button
            className="h-8 w-full justify-start gap-2"
            onClick={startNewChat}
            disabled={isStreaming}
          >
            <Plus />
            New chat
            <span className="ml-auto text-xs font-normal text-primary-foreground/70">
              ⌘/Ctrl K
            </span>
          </Button>
          <Button
            variant="outline"
            className="h-8 w-full justify-start gap-2"
            onClick={() => {
              dispatch(setRepositoryPickerOpen(true));
              setOpenMobile(false);
            }}
            disabled={isStreaming}
          >
            <Plus />
            Add repository
          </Button>
          <RepositorySelector
            repositories={repositories}
            selectedRepositoryId={selectedRepositoryId}
            disabled={isStreaming}
            isAnonymous={accountProfile?.isAnonymous ?? true}
            onSelectRepository={changeRepository}
            onDeleteRepository={removeRepository}
          />
        </SidebarHeader>

        <SidebarContent className="overflow-hidden">
          <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
            {(actionError || rooms?.error) && (
              <div className="px-3 py-2">
                <p role="alert" className="text-xs text-destructive">
                  {actionError ?? rooms?.error}
                </p>
                {rooms?.status === "failed" && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto px-0 text-xs"
                    onClick={retryLoadChatRooms}
                  >
                    Retry loading chats
                  </Button>
                )}
              </div>
            )}

            <ChatConversationGroup
              title="Pinned"
              label="Pinned conversations"
              conversations={pinnedConversations}
              isLoading={isLoadingChatRooms}
              skeletonCount={2}
              emptyMessage="No chats pinned yet."
              hasMore={hasMorePinned}
              isLoadingMore={isLoadingMorePinned}
              isStreaming={isStreaming}
              loadMoreLabel="Load more pinned"
              onLoadMore={() => loadMoreChatRooms("pinned")}
              renderConversation={renderConversation}
            />

            <Separator className="mx-4 my-1 w-auto" />

            <ChatConversationGroup
              title="Recent"
              label="Recent conversations"
              conversations={recentConversations}
              isLoading={isLoadingChatRooms && recentConversations.length === 0}
              skeletonCount={4}
              emptyMessage="No recent chats."
              hasMore={hasMoreRecent}
              isLoadingMore={isLoadingMoreRecent}
              isStreaming={isStreaming}
              loadMoreLabel="Load more chats"
              onLoadMore={() => loadMoreChatRooms("un-pinned")}
              renderConversation={renderConversation}
            />
          </div>
        </SidebarContent>

        <SidebarSeparator />
        <SidebarFooter className="gap-2 p-3">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="h-8 flex-1 justify-start gap-2"
              disabled={isNavigatingToEvaluation}
              onClick={() => {
                setOpenMobile(false);
                startEvaluationNavigation(() => {
                  router.push("/evaluation/retrieval");
                });
              }}
            >
              {isNavigatingToEvaluation ? (
                <Spinner />
              ) : (
                <ChartNoAxesCombined aria-hidden="true" />
              )}
              {isNavigatingToEvaluation ? "Opening evaluation…" : "Evaluation"}
            </Button>
            <Button
              asChild
              variant="outline"
              size="icon"
              aria-label="View RepoDecoder on GitHub"
              title="View RepoDecoder on GitHub"
            >
              <a
                href="https://github.com/Dusk-wings/RepoDecoder"
                target="_blank"
                rel="noopener noreferrer"
              >
                <GithubLogoIcon />
              </a>
            </Button>
          </div>
          {accountProfile && <AccountProfile user={accountProfile} />}
        </SidebarFooter>
      </Sidebar>
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this chat?</DialogTitle>
            <DialogDescription>
              {deleteTarget
                ? `“${deleteTarget.title}” will be removed from your chat list. This action cannot be undone.`
                : "This chat will be removed from your chat list."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeletingConversation}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteConversation}
              disabled={isDeletingConversation}
            >
              {isDeletingConversation ? (
                <span className="flex items-center justify-center gap-2">
                  <Spinner />
                  <span>Deleting…</span>
                </span>
              ) : (
                "Delete chat"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
