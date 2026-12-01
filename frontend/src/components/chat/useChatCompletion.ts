"use client";

import {
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type SubmitEvent,
} from "react";
import { useDispatch } from "react-redux";

import { responseError, isRecord, userFacingError } from "@/components/chat/chat-utils";
import type { ChatMessage, ChatSource, FeedbackStatus, Repository, StreamEvent } from "@/components/chat/types";
import type { AppDispatch } from "@/store";
import { addRecentChatRoom } from "@/store/chatRoomsSlice";
import {
  appendConversationMessages,
  appendMessageContent,
  appendMessageTool,
  removeConversation,
  replaceConversationId,
  updateConversation,
  updateConversationMessage,
  upsertConversation,
} from "@/store/chatSlice";

type UseChatCompletionOptions = {
  activeId: string | null;
  setActiveId: Dispatch<SetStateAction<string | null>>;
  draft: string;
  setDraft: Dispatch<SetStateAction<string>>;
  selectedRepositoryId: string;
  selectedRepository: Repository | undefined;
  canChatWithSelectedRepository: boolean;
  setApiError: Dispatch<SetStateAction<string | null>>;
  updateChatUrl: (chatId: string, replace?: boolean) => void;
};

export function useChatCompletion({
  activeId,
  setActiveId,
  draft,
  setDraft,
  selectedRepositoryId,
  selectedRepository,
  canChatWithSelectedRepository,
  setApiError,
  updateChatUrl,
}: UseChatCompletionOptions) {
  const dispatch = useDispatch<AppDispatch>();
  const [isStreaming, setIsStreaming] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  async function submitMessage(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || isStreaming) return;
    if (!activeId && !canChatWithSelectedRepository) {
      setApiError(
        selectedRepository
          ? "This repository is still processing. You can chat when it is ready."
          : "Choose a ready repository before starting a chat.",
      );
      return;
    }

    const isNewChat = !activeId;
    const messageId = crypto.randomUUID();
    const pendingId = activeId ?? `pending-${messageId}`;
    const userMessage: ChatMessage = {
      id: `user-${messageId}`,
      role: "user",
      content,
    };
    const assistantMessage: ChatMessage = {
      id: `assistant-${crypto.randomUUID()}`,
      role: "assistant",
      content: "",
      status: "streaming",
    };

    if (isNewChat) {
      dispatch(upsertConversation({
          id: pendingId,
          title: content.slice(0, 40),
          repositoryId: selectedRepositoryId,
          pinned: false,
          messages: [userMessage, assistantMessage],
      }));
      setActiveId(pendingId);
    } else {
      dispatch(
        appendConversationMessages({
          chatId: activeId!,
          messages: [userMessage, assistantMessage],
        }),
      );
    }

    setDraft("");
    setApiError(null);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let uiConversationId = pendingId;
    let chatId = isNewChat ? null : activeId;
    let initialChatTitle = content.slice(0, 40);
    let completed = false;
    let cancelled = false;
    let streamError = false;

    const updateAssistantMessage = (changes: Partial<ChatMessage>) => {
      dispatch(
        updateConversationMessage({
          chatId: uiConversationId,
          messageId: assistantMessage.id,
          changes,
        }),
      );
    };

    const handleEvent = (event: StreamEvent) => {
      if (event.type === "conversation") {
        if (
          !isRecord(event.content) ||
          typeof event.content.chat_id !== "string" ||
          typeof event.content.conversation_id !== "string"
        ) {
          throw new Error(
            "The backend returned invalid conversation metadata.",
          );
        }

        const content = event.content;
        chatId = content.chat_id as string;
        updateAssistantMessage({
          conversationId: content.conversation_id as string,
          rating: "none",
        });
      } else if (event.type === "metadata") {
        if (
          !isRecord(event.content) ||
          typeof event.content.chat_id !== "string"
        ) {
          throw new Error("The backend returned invalid chat metadata.");
        }

        chatId = event.content.chat_id;
        if (isNewChat) {
          const createdChatId = event.content.chat_id;
          uiConversationId = createdChatId;
          const title =
            typeof event.content.chat_name === "string"
              ? event.content.chat_name
              : content.slice(0, 40);
          initialChatTitle = title;
          dispatch(
            replaceConversationId({
              from: pendingId,
              to: createdChatId,
              title,
            }),
          );
          dispatch(
            addRecentChatRoom({
              repositoryId: selectedRepositoryId,
              chatId: createdChatId,
            }),
          );
          setActiveId(createdChatId);
          updateChatUrl(createdChatId, true);
        }
      } else if (event.type === "token" && typeof event.content === "string") {
        dispatch(
          appendMessageContent({
            chatId: uiConversationId,
            messageId: assistantMessage.id,
            content: event.content,
          }),
        );
      } else if (event.type === "tool_call") {
        dispatch(
          appendMessageTool({
            chatId: uiConversationId,
            messageId: assistantMessage.id,
            name: event.name ?? "tool",
            argument: event.argument ?? "",
          }),
        );
      } else if (event.type === "sources" && Array.isArray(event.content)) {
        const sources = event.content.flatMap((source): ChatSource[] =>
          isRecord(source)
            ? [
                {
                  file_id:
                    typeof source.file_id === "string" ? source.file_id : null,
                  file_name:
                    typeof source.file_name === "string"
                      ? source.file_name
                      : undefined,
                  embed_id:
                    typeof source.embed_id === "string"
                      ? source.embed_id
                      : undefined,
                },
              ]
            : [],
        );
        updateAssistantMessage({ sources });
      } else if (event.type === "error") {
        streamError = true;
        updateAssistantMessage({ status: "error" });
        setApiError(
          userFacingError(event.status_code, event.content),
        );
      } else if (event.type === "end" && event.status === "cancelled") {
        cancelled = true;
        updateAssistantMessage({ status: "cancelled" });
      } else if (event.type === "end" && event.status === "success") {
        completed = true;
        updateAssistantMessage({ status: "complete" });
      }
    };

    try {
      const response = await fetch("/api/chat/completion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repo_id: isNewChat ? selectedRepositoryId : null,
          chat_id: isNewChat ? null : activeId,
          query: content,
        }),
        signal: controller.signal,
      });

      if (!response.ok) throw new Error(await responseError(response));
      if (!response.body)
        throw new Error("The backend returned an empty stream.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const consumeLine = (line: string) => {
        const trimmedLine = line.trim();
        if (!trimmedLine) return;

        let event: unknown;
        try {
          event = JSON.parse(trimmedLine);
        } catch {
          throw new Error("The backend returned an invalid chat event.");
        }
        if (!isRecord(event) || typeof event.type !== "string") {
          throw new Error("The backend returned an invalid chat event.");
        }
        handleEvent(event as StreamEvent);
      };

      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        let newlineIndex = buffer.indexOf("\n");
        while (newlineIndex !== -1) {
          consumeLine(buffer.slice(0, newlineIndex));
          buffer = buffer.slice(newlineIndex + 1);
          newlineIndex = buffer.indexOf("\n");
        }
        if (done) break;
      }
      consumeLine(buffer);

      if (
        !completed &&
        !cancelled &&
        !streamError &&
        !controller.signal.aborted
      ) {
        throw new Error("The chat stream ended before completion.");
      }

      if (streamError && isNewChat && !chatId) {
        dispatch(removeConversation(pendingId));
        setActiveId(null);
      }

      const completedChatId = chatId;
      if (completed && completedChatId) {
        const chatNameUrl = `/api/chat/chat-name/${encodeURIComponent(completedChatId)}`;
        const loadChatName = async () => {
          const nameResponse = await fetch(chatNameUrl, {
            signal: controller.signal,
            cache: "no-store",
          });
          if (!nameResponse.ok)
            throw new Error(await responseError(nameResponse));
          const nameBody: unknown = await nameResponse.json();
          if (!isRecord(nameBody) || typeof nameBody.data !== "string") {
            throw new Error("The backend returned an invalid chat name.");
          }
          return nameBody.data;
        };
        const chatName = await loadChatName();
        dispatch(
          updateConversation({
            id: completedChatId,
            changes: { title: chatName },
          }),
        );

        if (isNewChat && chatName === initialChatTitle) {
          void (async () => {
            for (let attempt = 0; attempt < 10; attempt += 1) {
              await new Promise((resolve) => setTimeout(resolve, 1000));
              const refreshedChatName = await loadChatName();
              dispatch(
                updateConversation({
                  id: completedChatId,
                  changes: { title: refreshedChatName },
                }),
              );
              if (refreshedChatName !== initialChatTitle) return;
            }
          })().catch((error: unknown) => {
            if (controller.signal.aborted) return;
            console.error("Unable to refresh the generated chat name:", error);
            setApiError(
              error instanceof Error
                ? error.message
                : "Unable to refresh the generated chat name.",
            );
          });
        }
      }
    } catch (error) {
      if (controller.signal.aborted || cancelled) {
        updateAssistantMessage({ status: "cancelled" });
        if (isNewChat && !chatId) {
          dispatch(removeConversation(pendingId));
          setActiveId(null);
        }
      } else {
        console.error("Chat completion failed:", error);
        setApiError(
          userFacingError(
            undefined,
            error instanceof Error ? error.message : error,
          ),
        );
        if (isNewChat && !chatId) {
          dispatch(removeConversation(pendingId));
          setActiveId(null);
          setDraft(content);
        } else {
          updateAssistantMessage({ status: "complete" });
        }
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
      if (isNewChat && chatId) {
        updateChatUrl(chatId, true);
      }
    }
  }

  async function updateMessageFeedback(
    messageId: string,
    conversationId: string,
    currentRating: FeedbackStatus | undefined,
    requestedRating: Exclude<FeedbackStatus, "none">,
  ) {
    if (!activeId) return;
    const status = currentRating === requestedRating ? "none" : requestedRating;

    dispatch(
      updateConversationMessage({
        chatId: activeId,
        messageId,
        changes: { rating: status, ratingPending: true },
      }),
    );

    try {
      const response = await fetch("/api/chat/update-status", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: activeId,
          conversation_id: conversationId,
          status,
        }),
      });
      if (!response.ok) throw new Error(await responseError(response));

      dispatch(
        updateConversationMessage({
          chatId: activeId,
          messageId,
          changes: { ratingPending: false },
        }),
      );
    } catch (error) {
      console.error("Unable to update response feedback:", error);
      setApiError(
        error instanceof Error
          ? error.message
          : "Unable to update response feedback.",
      );
      dispatch(
        updateConversationMessage({
          chatId: activeId,
          messageId,
          changes: { rating: currentRating ?? "none", ratingPending: false },
        }),
      );
    }
  }

  function cancelResponse() {
    abortControllerRef.current?.abort();
  }

  return { cancelResponse, isStreaming, submitMessage, updateMessageFeedback };
}
