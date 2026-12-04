"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { usePathname } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";

import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import { useChatCompletion } from "@/components/chat/useChatCompletion";
import { ChatMainPanel } from "@/components/chat/ChatMainPanel";
import {
  isRecord,
  responseError,
  userFacingError,
} from "@/components/chat/chat-utils";
import type { AppDispatch, RootState } from "@/store";
import {
  fetchConversationHistory,
  updateConversation,
} from "@/store/chatSlice";
import {
  addPendingRepositoryUrl,
  fetchPublicRepositories,
  fetchRepositories,
  removePendingRepositoryUrls,
  selectRepositories,
  setRepositoryPickerOpen,
  setSelectedRepositoryId,
} from "@/store/repositorySlice";
import type { RepositoryAssignmentSource } from "@/components/chat/types";

function updateChatUrl(chatId: string | null, replace = false) {
  const path = chatId ? `/chat/${encodeURIComponent(chatId)}` : "/chat";
  if (window.location.pathname === path) return;

  if (replace) {
    window.history.replaceState(null, "", path);
  } else {
    window.history.pushState(null, "", path);
  }
}

export default function ChatPage({
  initialChatId,
}: {
  initialChatId?: string;
}) {
  const pathname = usePathname();
  const encodedRouteChatId = pathname.match(/^\/chat\/([^/]+)\/?$/)?.[1];
  const routeChatId = encodedRouteChatId
    ? decodeURIComponent(encodedRouteChatId)
    : undefined;
  const dispatch = useDispatch<AppDispatch>();
  const conversations = useSelector(
    (state: RootState) => state.chat.conversations,
  );
  const conversationHistory = useSelector(
    (state: RootState) => state.chat.conversationHistory,
  );
  const repositories = useSelector(selectRepositories);
  const pendingRepositoryUrls = useSelector(
    (state: RootState) => state.repositories.pendingUrls,
  );
  const publicRepositories = useSelector(
    (state: RootState) => state.repositories.publicItems,
  );
  const publicRepositoriesStatus = useSelector(
    (state: RootState) => state.repositories.publicStatus,
  );
  const publicRepositoriesError = useSelector(
    (state: RootState) => state.repositories.publicError,
  );
  const selectedRepositoryId = useSelector(
    (state: RootState) => state.repositories.selectedId,
  );
  const repositoryPickerOpen = useSelector(
    (state: RootState) => state.repositories.pickerOpen,
  );
  const isLoadingRepositories = useSelector(
    (state: RootState) =>
      state.repositories.status === "idle" ||
      state.repositories.status === "loading",
  );
  const isLoadingPublicRepositories =
    publicRepositoriesStatus === "idle" || publicRepositoriesStatus === "loading";
  const [isAnonymous, setIsAnonymous] = useState<boolean | null>(null);
  const [activeId, setActiveId] = useState<string | null>(
    initialChatId ?? null,
  );
  const [draft, setDraft] = useState("");
  const [apiError, setApiError] = useState<string | null>(null);
  const [repoError, setRepoError] = useState<string | null>(null);
  const repositoryPickerError = repoError ?? publicRepositoriesError;
  const [isAddingRepository, setIsAddingRepository] = useState(false);
  const [addingRepositorySource, setAddingRepositorySource] =
    useState<RepositoryAssignmentSource | null>(null);
  const [addingRepositoryUrl, setAddingRepositoryUrl] = useState<string | null>(
    null,
  );
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [historyLoadRetryCount, setHistoryLoadRetryCount] = useState(0);
  const loadedConversationHistoryIdsRef = useRef(new Set<string>());
  const loadingHistoryPagesRef = useRef(new Set<string>());
  const messageScrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollToBottomChatIdRef = useRef<string | null>(null);

  useEffect(() => {
    const supabase = createSupabaseClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAnonymous(session ? Boolean(session.user.is_anonymous) : null);
    });

    supabase.auth
      .getUser()
      .then(({ data: { user }, error }) => {
        if (error) {
          console.error(
            "Unable to determine the chat user's account type:",
            error,
          );
          setIsAnonymous(false);
          return;
        }

        setIsAnonymous(Boolean(user?.is_anonymous));
      })
      .catch((error: unknown) => {
        console.error(
          "Unable to determine the chat user's account type:",
          error,
        );
        setIsAnonymous(false);
      });

    return () => subscription.unsubscribe();
  }, []);

  // Route changes must update the locally selected conversation.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!routeChatId) {
      setActiveId(null);
      setDraft("");
      return;
    }

    scrollToBottomChatIdRef.current = routeChatId;
    setActiveId(routeChatId);
  }, [routeChatId]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!routeChatId) return;

    const controller = new AbortController();
    fetch(`/api/chat/chat-name/${encodeURIComponent(routeChatId)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response));
        const body: unknown = await response.json();
        if (!isRecord(body) || typeof body.data !== "string") {
          throw new Error("The backend returned an invalid chat name.");
        }
        const chatName = body.data;

        dispatch(updateConversation({
          id: routeChatId,
          changes: { title: chatName },
        }));
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Unable to load the chat name:", error);
        setApiError(
          userFacingError(
            undefined,
            error instanceof Error ? error.message : error,
          ),
        );
      });

    return () => controller.abort();
  }, [dispatch, routeChatId]);

  const loadUserRepositories = useCallback(
    async (signal?: AbortSignal, selectedPendingUrl?: string) => {
      const assignedRepositories = await dispatch(
        fetchRepositories(undefined, { signal }),
      ).unwrap();
      const assignedUrls = new Set(
        assignedRepositories.map((repository) =>
          repository.url.replace(/\/+$/, ""),
        ),
      );
      const urlsToMatch = selectedPendingUrl
        ? [...new Set([...pendingRepositoryUrls, selectedPendingUrl])]
        : pendingRepositoryUrls;
      const matchedPendingUrls = urlsToMatch.filter((url) =>
        assignedUrls.has(url.replace(/\/+$/, "")),
      );
      if (matchedPendingUrls.length > 0) {
        const selectedUrl =
          selectedPendingUrl ??
          (selectedRepositoryId.startsWith("pending:")
            ? selectedRepositoryId.slice("pending:".length)
            : null);
        if (selectedUrl) {
          const assigned = assignedRepositories.find(
            (repository) =>
              repository.url.replace(/\/+$/, "") ===
              selectedUrl.replace(/\/+$/, ""),
          );
          if (assigned) dispatch(setSelectedRepositoryId(assigned.id));
        }
        dispatch(removePendingRepositoryUrls(matchedPendingUrls));
      }

      return assignedRepositories;
    },
    [dispatch, pendingRepositoryUrls, selectedRepositoryId],
  );

  const loadConversationHistoryPage = useCallback(
    async (
      chatId: string,
      page: number,
      signal?: AbortSignal,
      prepend = false,
    ) => {
      const history = await dispatch(
        fetchConversationHistory(
          { chatId, page, prepend },
          { signal },
        ),
      ).unwrap();
      if (page === 1) {
        scrollToBottomChatIdRef.current = chatId;
      }
      if (history.repositoryId) {
        dispatch(setSelectedRepositoryId(history.repositoryId));
      }
      if (page === 1) loadedConversationHistoryIdsRef.current.add(chatId);
      return history.entryCount;
    },
    [dispatch],
  );

  const addRepository = useCallback(
    async (rawUrl: string, source: RepositoryAssignmentSource) => {
      const url = rawUrl.trim().replace(/\/+$/, "");
      if (!url.startsWith("https://github.com/")) {
        setRepoError("Enter a valid GitHub repository URL.");
        return;
      }
      if (isAnonymous && repositories.length >= 2) {
        setRepoError("Guest accounts can add up to 2 repositories.");
        return;
      }

      setIsAddingRepository(true);
      setAddingRepositorySource(source);
      setAddingRepositoryUrl(source === "public" ? url : null);
      setRepoError(null);
      try {
        const response = await fetch("/api/chat/repositories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ github_url: url }),
        });
        if (!response.ok) throw new Error(await responseError(response));

        if (!isAnonymous) {
          dispatch(addPendingRepositoryUrl(url));
          dispatch(setSelectedRepositoryId(`pending:${url}`));
        }

        const assignedRepositories = await loadUserRepositories(
          undefined,
          isAnonymous ? undefined : url,
        );
        if (activeId) {
          const addedRepository = assignedRepositories.find(
            (repository) =>
              repository.url.replace(/\/+$/, "") === url,
          );
          const activeRepositoryId = conversations.find(
            (conversation) => conversation.id === activeId,
          )?.repositoryId;
          if (!addedRepository || activeRepositoryId !== addedRepository.id) {
            updateChatUrl(null);
          }
        }
        setRepositoryUrl("");
        dispatch(setRepositoryPickerOpen(false));
      } catch (error) {
        console.error("Unable to add repository:", error);
        setRepoError(
          error instanceof Error ? error.message : "Unable to add repository.",
        );
      } finally {
        setIsAddingRepository(false);
        setAddingRepositorySource(null);
        setAddingRepositoryUrl(null);
      }
    },
    [
      activeId,
      conversations,
      dispatch,
      isAnonymous,
      loadUserRepositories,
      repositories.length,
    ],
  );

  useEffect(() => {
    const controller = new AbortController();

    loadUserRepositories(controller.signal)
      .then((loadedRepositories) => {
        if (loadedRepositories.length === 0) {
          return dispatch(
            fetchPublicRepositories(undefined, { signal: controller.signal }),
          );
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Unable to load chat repositories:", error);
        setRepoError(
          error instanceof Error
            ? error.message
            : "Unable to load repositories.",
        );
        return dispatch(
          fetchPublicRepositories(undefined, { signal: controller.signal }),
        );
      });

    return () => controller.abort();
  }, [dispatch, loadUserRepositories]);

  useEffect(() => {
    if (
      !repositoryPickerOpen ||
      publicRepositoriesStatus === "loading" ||
      publicRepositoriesStatus === "succeeded"
    ) {
      return;
    }
    void dispatch(fetchPublicRepositories());
  }, [dispatch, publicRepositoriesStatus, repositoryPickerOpen]);

  const hasProcessingRepositories = repositories.some(
    (repository) => repository.status.toUpperCase() === "PROCESSING",
  );
  useEffect(() => {
    if (!hasProcessingRepositories && pendingRepositoryUrls.length === 0)
      return;

    const intervalId = window.setInterval(
      () => {
        loadUserRepositories().catch((error: unknown) => {
          console.error("Unable to refresh repository status:", error);
          setRepoError(
            error instanceof Error
              ? error.message
              : "Unable to refresh repository status.",
          );
        });
      },
      5 * 60 * 1000,
    );

    return () => window.clearInterval(intervalId);
  }, [
    hasProcessingRepositories,
    pendingRepositoryUrls.length,
    loadUserRepositories,
  ]);

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeId,
  );
  const activeHistory = activeId ? conversationHistory[activeId] : undefined;
  const activeConversationHasMessages = Boolean(
    activeConversation?.messages.length,
  );
  useLayoutEffect(() => {
    const chatId = scrollToBottomChatIdRef.current;
    if (!chatId || chatId !== activeId) return;

    if (!activeConversationHasMessages) {
      if (activeHistory?.status === "succeeded") {
        scrollToBottomChatIdRef.current = null;
      }
      return;
    }

    const container = messageScrollContainerRef.current;
    if (!container) return;

    container.scrollTop = container.scrollHeight;
    scrollToBottomChatIdRef.current = null;
  }, [
    activeConversationHasMessages,
    activeId,
    activeHistory,
    isAnonymous,
    isLoadingRepositories,
  ]);
  useEffect(() => {
    if (
      !activeId ||
      activeId.startsWith("pending-") ||
      activeConversationHasMessages ||
      loadedConversationHistoryIdsRef.current.has(activeId)
    ) {
      return;
    }

    const chatId = activeId;
    const controller = new AbortController();

    loadConversationHistoryPage(chatId, 1, controller.signal)
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Unable to load conversation history:", error);
      });

    return () => controller.abort();
  }, [
    activeConversationHasMessages,
    activeId,
    historyLoadRetryCount,
    loadConversationHistoryPage,
  ]);
  const selectedRepository = repositories.find(
    (repository) => repository.id === selectedRepositoryId,
  );
  const isSelectedRepositoryReady =
    selectedRepository?.status.toUpperCase() === "COMPLETED";
  const canChatWithSelectedRepository =
    isSelectedRepositoryReady;
  const {
    cancelResponse,
    isStreaming,
    submitMessage,
    updateMessageFeedback,
  } = useChatCompletion({
    activeId,
    setActiveId,
    draft,
    setDraft,
    selectedRepositoryId,
    selectedRepository,
    canChatWithSelectedRepository,
    setApiError,
    updateChatUrl,
  });

  async function loadOlderConversationHistory(chatId: string) {
    const pagination = conversationHistory[chatId];
    if (!pagination?.hasMore) return;

    const page = pagination.page + 1;
    const key = `${chatId}:${page}`;
    if (loadingHistoryPagesRef.current.has(key)) return;

    loadingHistoryPagesRef.current.add(key);

    try {
      await loadConversationHistoryPage(chatId, page, undefined, true);
    } catch (error) {
      console.error("Unable to load older conversation messages:", error);
    } finally {
      loadingHistoryPagesRef.current.delete(key);
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  return (
    <ChatMainPanel
      conversation={{
        activeConversation,
        activeHistory,
        activeId,
        onRetryHistory: () =>
          setHistoryLoadRetryCount((count) => count + 1),
        onLoadOlder: (chatId) => {
          void loadOlderConversationHistory(chatId);
        },
        scrollContainerRef: messageScrollContainerRef,
        onRateMessage: updateMessageFeedback,
      }}
      repository={{
        isAnonymous,
        isLoadingRepositories,
        repositories,
        publicRepositories,
        isLoadingPublicRepositories,
        isAddingRepository,
        addingRepositorySource,
        addingRepositoryUrl,
        repositoryUrl,
        repoError: repositoryPickerError,
        onRepositoryUrlChange: setRepositoryUrl,
        onAssignRepository: addRepository,
        canChatWithSelectedRepository,
        selectedRepository,
        repositoryPickerOpen,
        onRepositoryPickerOpenChange: (open) =>
          dispatch(setRepositoryPickerOpen(open)),
      }}
      composer={{
        isStreaming,
        apiError,
        draft,
        onDraftChange: setDraft,
        onSubmitMessage: submitMessage,
        onComposerKeyDown: handleComposerKeyDown,
        onCancelResponse: cancelResponse,
      }}
    />
  );
}
