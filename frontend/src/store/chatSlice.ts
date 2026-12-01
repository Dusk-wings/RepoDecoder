import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";

import {
  isRecord,
  parseHistoryItem,
  responseError,
} from "@/components/chat/chat-utils";
import type {
  ChatMessage,
  Conversation,
} from "@/components/chat/types";

const CONVERSATION_HISTORY_PAGE_SIZE = 10;

type RequestStatus = "idle" | "loading" | "succeeded" | "failed";

export type ConversationHistory = {
  repositoryId?: string;
  page: number;
  hasMore: boolean;
  status: RequestStatus;
  error?: string;
};

type FetchHistoryArgs = {
  chatId: string;
  page: number;
  prepend?: boolean;
};

type FetchHistoryResult = {
  chatId: string;
  page: number;
  messages: ChatMessage[];
  repositoryId?: string;
  entryCount: number;
  hasMore: boolean;
  prepend: boolean;
};

type ChatState = {
  conversations: Conversation[];
  pendingChatActions: Record<string, boolean>;
  conversationHistory: Record<string, ConversationHistory>;
};

const initialState: ChatState = {
  conversations: [],
  pendingChatActions: {},
  conversationHistory: {},
};

type TogglePinArgs = {
  chatId: string;
  repositoryId: string;
  pinned: boolean;
  previousPinned: boolean;
};

type RenameChatArgs = {
  chatId: string;
  title: string;
  previousTitle: string;
};

type DeleteChatArgs = {
  chatId: string;
  conversation: Conversation;
  index: number;
};

export const toggleChatPin = createAsyncThunk<void, TogglePinArgs>(
  "chat/togglePin",
  async ({ chatId, pinned }, { signal }) => {
    const response = await fetch(
      `/api/chat/rooms/pin/${encodeURIComponent(chatId)}`,
      { method: pinned ? "POST" : "DELETE", signal },
    );
    if (!response.ok) throw new Error(await responseError(response));
  },
);

export const renameChat = createAsyncThunk<void, RenameChatArgs>(
  "chat/rename",
  async ({ chatId, title }, { signal }) => {
    const response = await fetch("/api/chat/rooms/edit-name", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, chat_name: title }),
      signal,
    });
    if (!response.ok) throw new Error(await responseError(response));
  },
);

export const deleteChat = createAsyncThunk<void, DeleteChatArgs>(
  "chat/delete",
  async ({ chatId }, { signal }) => {
    const response = await fetch(
      `/api/chat/rooms/${encodeURIComponent(chatId)}`,
      { method: "DELETE", signal },
    );
    if (!response.ok) throw new Error(await responseError(response));
  },
);

export const fetchConversationHistory = createAsyncThunk<
  FetchHistoryResult,
  FetchHistoryArgs
>("chat/fetchConversationHistory", async (args, { signal }) => {
  const { chatId, page, prepend = false } = args;
  const response = await fetch(
    `/api/chat/history/${encodeURIComponent(chatId)}/${page}`,
    { signal, cache: "no-store" },
  );
  if (!response.ok) throw new Error(await responseError(response));

  const body: unknown = await response.json();
  if (!isRecord(body)) {
    throw new Error("The backend returned an invalid conversation page.");
  }

  const entries = Array.isArray(body.data)
    ? body.data
    : isRecord(body.data)
      ? [body.data]
      : null;
  if (!entries) {
    throw new Error("The backend returned an invalid conversation page.");
  }

  const messages = [...entries]
    .reverse()
    .flatMap((entry) => parseHistoryItem(entry));
  const repositoryId =
    entries.reduce<string | null>((id, entry) => {
      if (id || !isRecord(entry)) return id;
      return typeof entry.repo_id === "string" ? entry.repo_id : null;
    }, null) ?? undefined;

  return {
    chatId,
    page,
    messages,
    repositoryId,
    entryCount: entries.length,
    hasMore: entries.length >= CONVERSATION_HISTORY_PAGE_SIZE,
    prepend,
  };
});

const chatSlice = createSlice({
  name: "chat",
  initialState,
  reducers: {
    mergeChatRooms(
      state,
      action: PayloadAction<{ repositoryId: string; conversations: Conversation[] }>,
    ) {
      const { repositoryId, conversations } = action.payload;
      for (const conversation of conversations) {
        const existing = state.conversations.find(
          ({ id, repositoryId: existingRepositoryId }) =>
            id === conversation.id &&
            existingRepositoryId === repositoryId,
        );
        if (existing) {
          existing.title = conversation.title;
          existing.pinned = conversation.pinned;
        } else {
          state.conversations.push(conversation);
        }
      }
    },
    mergeMoreChatRooms(
      state,
      action: PayloadAction<{ repositoryId: string; conversations: Conversation[] }>,
    ) {
      for (const conversation of action.payload.conversations) {
        const existing = state.conversations.find(
          ({ id }) => id === conversation.id,
        );
        if (existing) {
          existing.title = conversation.title;
          existing.pinned = conversation.pinned;
          existing.repositoryId = conversation.repositoryId;
        } else {
          state.conversations.push(conversation);
        }
      }
    },
    upsertConversation(state, action: PayloadAction<Conversation>) {
      const index = state.conversations.findIndex(
        ({ id }) => id === action.payload.id,
      );
      if (index === -1) state.conversations.unshift(action.payload);
      else state.conversations[index] = action.payload;
    },
    updateConversation(
      state,
      action: PayloadAction<{ id: string; changes: Partial<Conversation> }>,
    ) {
      const conversation = state.conversations.find(
        ({ id }) => id === action.payload.id,
      );
      if (conversation) {
        Object.assign(conversation, action.payload.changes);
      } else if (typeof action.payload.changes.title === "string") {
        state.conversations.unshift({
          id: action.payload.id,
          title: action.payload.changes.title,
          repositoryId: "",
          pinned: false,
          messages: [],
        });
      }
    },
    updateConversationMessage(
      state,
      action: PayloadAction<{
        chatId: string;
        messageId: string;
        changes: Partial<ChatMessage>;
      }>,
    ) {
      const conversation = state.conversations.find(
        ({ id }) => id === action.payload.chatId,
      );
      const message = conversation?.messages.find(
        ({ id }) => id === action.payload.messageId,
      );
      if (message) Object.assign(message, action.payload.changes);
    },
    appendConversationMessages(
      state,
      action: PayloadAction<{ chatId: string; messages: ChatMessage[] }>,
    ) {
      const conversation = state.conversations.find(
        ({ id }) => id === action.payload.chatId,
      );
      conversation?.messages.push(...action.payload.messages);
    },
    appendMessageContent(
      state,
      action: PayloadAction<{ chatId: string; messageId: string; content: string }>,
    ) {
      const message = state.conversations
        .find(({ id }) => id === action.payload.chatId)
        ?.messages.find(({ id }) => id === action.payload.messageId);
      if (message) message.content += action.payload.content;
    },
    appendMessageTool(
      state,
      action: PayloadAction<{
        chatId: string;
        messageId: string;
        name: string;
        argument: string;
      }>,
    ) {
      const message = state.conversations
        .find(({ id }) => id === action.payload.chatId)
        ?.messages.find(({ id }) => id === action.payload.messageId);
      if (message) {
        message.tools ??= [];
        message.tools.push({
          name: action.payload.name,
          argument: action.payload.argument,
        });
      }
    },
    removeConversation(state, action: PayloadAction<string>) {
      state.conversations = state.conversations.filter(
        ({ id }) => id !== action.payload,
      );
    },
    replaceConversationId(
      state,
      action: PayloadAction<{ from: string; to: string; title: string }>,
    ) {
      const conversation = state.conversations.find(
        ({ id }) => id === action.payload.from,
      );
      if (conversation) {
        conversation.id = action.payload.to;
        conversation.title = action.payload.title;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchConversationHistory.pending, (state, action) => {
        const chatId = action.meta.arg.chatId;
        const current = state.conversationHistory[chatId];
        state.conversationHistory[chatId] = {
          repositoryId: current?.repositoryId,
          page: current?.page ?? 0,
          hasMore: current?.hasMore ?? false,
          status: "loading",
        };
      })
      .addCase(fetchConversationHistory.fulfilled, (state, action) => {
        const result = action.payload;
        const current = state.conversationHistory[result.chatId];
        state.conversationHistory[result.chatId] = {
          repositoryId: result.repositoryId ?? current?.repositoryId,
          page: result.page,
          hasMore: result.hasMore,
          status: "succeeded",
        };
        let conversation = state.conversations.find(
          ({ id }) => id === result.chatId,
        );
        if (!conversation) {
          conversation = {
            id: result.chatId,
            title: "Chat",
            repositoryId: result.repositoryId ?? "",
            pinned: false,
            messages: [],
          };
          state.conversations.unshift(conversation);
        }
        conversation.repositoryId =
          result.repositoryId ?? conversation.repositoryId;
        conversation.messages = result.prepend
          ? [...result.messages, ...conversation.messages]
          : result.messages;
      })
      .addCase(fetchConversationHistory.rejected, (state, action) => {
        const chatId = action.meta.arg.chatId;
        const current = state.conversationHistory[chatId];
        state.conversationHistory[chatId] = {
          repositoryId: current?.repositoryId,
          page: current?.page ?? 0,
          hasMore: current?.hasMore ?? false,
          status: action.meta.aborted
            ? current?.page
              ? "succeeded"
              : "idle"
            : "failed",
          error: action.meta.aborted
            ? undefined
            : (action.error.message ?? "Unable to load conversation history."),
        };
      })
      .addCase(toggleChatPin.pending, (state, action) => {
        const { chatId, pinned } = action.meta.arg;
        state.pendingChatActions[chatId] = true;
        const conversation = state.conversations.find(({ id }) => id === chatId);
        if (conversation) conversation.pinned = pinned;
      })
      .addCase(toggleChatPin.fulfilled, (state, action) => {
        delete state.pendingChatActions[action.meta.arg.chatId];
      })
      .addCase(toggleChatPin.rejected, (state, action) => {
        const { chatId, previousPinned } = action.meta.arg;
        delete state.pendingChatActions[chatId];
        const conversation = state.conversations.find(({ id }) => id === chatId);
        if (conversation) conversation.pinned = previousPinned;
      })
      .addCase(renameChat.pending, (state, action) => {
        const { chatId, title } = action.meta.arg;
        state.pendingChatActions[chatId] = true;
        const conversation = state.conversations.find(({ id }) => id === chatId);
        if (conversation) conversation.title = title;
      })
      .addCase(renameChat.fulfilled, (state, action) => {
        delete state.pendingChatActions[action.meta.arg.chatId];
      })
      .addCase(renameChat.rejected, (state, action) => {
        const { chatId, previousTitle } = action.meta.arg;
        delete state.pendingChatActions[chatId];
        const conversation = state.conversations.find(({ id }) => id === chatId);
        if (conversation) conversation.title = previousTitle;
      })
      .addCase(deleteChat.pending, (state, action) => {
        state.pendingChatActions[action.meta.arg.chatId] = true;
        state.conversations = state.conversations.filter(
          ({ id }) => id !== action.meta.arg.chatId,
        );
      })
      .addCase(deleteChat.fulfilled, (state, action) => {
        delete state.pendingChatActions[action.meta.arg.chatId];
      })
      .addCase(deleteChat.rejected, (state, action) => {
        const { chatId, conversation, index } = action.meta.arg;
        delete state.pendingChatActions[chatId];
        state.conversations.splice(index, 0, conversation);
      });
  },
});

export const {
  appendConversationMessages,
  appendMessageContent,
  appendMessageTool,
  mergeChatRooms,
  mergeMoreChatRooms,
  removeConversation,
  replaceConversationId,
  updateConversation,
  updateConversationMessage,
  upsertConversation,
} = chatSlice.actions;

export default chatSlice.reducer;
