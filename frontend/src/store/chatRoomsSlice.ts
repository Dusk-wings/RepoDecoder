import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";

import { isRecord, responseError } from "@/components/chat/chat-utils";
import type {
  ChatRoomListType,
  ChatRoomPagination,
  Conversation,
} from "@/components/chat/types";
import {
  deleteChat,
  mergeChatRooms,
  mergeMoreChatRooms,
  toggleChatPin,
} from "./chatSlice";

const PINNED_CHAT_PAGE_SIZE = 5;
const UNPINNED_CHAT_PAGE_SIZE = 10;

type RequestStatus = "idle" | "loading" | "succeeded" | "failed";

type RepositoryChatRooms = {
  status: RequestStatus;
  pinned: string[];
  unpinned: string[];
  pendingCreatedChatIds: string[];
  pagination?: ChatRoomPagination;
  loadingMore: Record<ChatRoomListType, boolean>;
  error?: string;
};

type ChatRoomsState = {
  byRepository: Record<string, RepositoryChatRooms>;
};

const initialState: ChatRoomsState = {
  byRepository: {},
};

function parseChatRoomItems(
  value: unknown,
  repositoryId: string,
  pinned: boolean,
): Conversation[] {
  if (!Array.isArray(value)) {
    throw new Error("The backend returned an invalid chat-room list.");
  }

  return value.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.chat_id !== "string" ||
      typeof item.chat_name !== "string"
    ) {
      throw new Error("The backend returned an invalid chat room.");
    }

    return {
      id: item.chat_id,
      title: item.chat_name,
      repositoryId,
      pinned,
      messages: [],
    };
  });
}

function getRoomState(state: ChatRoomsState, repositoryId: string) {
  return (
    state.byRepository[repositoryId] ??
    (state.byRepository[repositoryId] = {
      status: "idle",
      pinned: [],
      unpinned: [],
      pendingCreatedChatIds: [],
      loadingMore: { pinned: false, "un-pinned": false },
    })
  );
}

export const fetchChatRooms = createAsyncThunk<
  {
    repositoryId: string;
    pinned: Conversation[];
    unpinned: Conversation[];
  },
  string
>("chatRooms/fetch", async (repositoryId, { dispatch, signal }) => {
  const response = await fetch(
    `/api/chat/rooms/${encodeURIComponent(repositoryId)}`,
    { signal, cache: "no-store" },
  );
  if (!response.ok) throw new Error(await responseError(response));

  const body: unknown = await response.json();
  if (!isRecord(body) || !isRecord(body.data)) {
    throw new Error("The backend returned an invalid chat-room response.");
  }

  const pinned = parseChatRoomItems(body.data.pinned, repositoryId, true);
  const unpinned = parseChatRoomItems(body.data.all_chats, repositoryId, false);
  dispatch(mergeChatRooms({ repositoryId, conversations: pinned }));
  dispatch(mergeChatRooms({ repositoryId, conversations: unpinned }));
  return { repositoryId, pinned, unpinned };
});

export const fetchMoreChatRooms = createAsyncThunk<
  {
    repositoryId: string;
    list: ChatRoomListType;
    page: number;
    count: number;
    conversationIds: string[];
  },
  { repositoryId: string; list: ChatRoomListType; page: number }
>(
  "chatRooms/fetchMore",
  async ({ repositoryId, list, page }, { dispatch, signal }) => {
    const response = await fetch(
      `/api/chat/rooms/${encodeURIComponent(repositoryId)}/load-more/${list}/${page}`,
      { signal, cache: "no-store" },
    );
    if (!response.ok) throw new Error(await responseError(response));

    const body: unknown = await response.json();
    if (!isRecord(body)) {
      throw new Error("The backend returned an invalid chat page.");
    }

    const pinned = list === "pinned";
    const conversations = parseChatRoomItems(body.data, repositoryId, pinned);
    dispatch(mergeMoreChatRooms({ repositoryId, conversations }));
    return {
      repositoryId,
      list,
      page,
      count: conversations.length,
      conversationIds: conversations.map(({ id }) => id),
    };
  },
);

const chatRoomsSlice = createSlice({
  name: "chatRooms",
  initialState,
  reducers: {
    addRecentChatRoom(
      state,
      action: PayloadAction<{ repositoryId: string; chatId: string }>,
    ) {
      const { repositoryId, chatId } = action.payload;
      const rooms = getRoomState(state, repositoryId);
      rooms.pinned = rooms.pinned.filter((id) => id !== chatId);
      rooms.unpinned = [
        chatId,
        ...rooms.unpinned.filter((id) => id !== chatId),
      ];
      if (!rooms.pendingCreatedChatIds.includes(chatId)) {
        rooms.pendingCreatedChatIds.push(chatId);
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchChatRooms.pending, (state, action) => {
        const rooms = getRoomState(state, action.meta.arg);
        rooms.status = "loading";
        rooms.error = undefined;
      })
      .addCase(fetchChatRooms.fulfilled, (state, action) => {
        const { repositoryId, pinned, unpinned } = action.payload;
        const rooms = getRoomState(state, repositoryId);
        const pinnedIds = pinned.map(({ id }) => id);
        const unpinnedIds = unpinned.map(({ id }) => id);
        const listedIds = new Set([...pinnedIds, ...unpinnedIds]);
        const pendingCreatedChatIds = rooms.pendingCreatedChatIds.filter(
          (id) => !listedIds.has(id),
        );
        rooms.status = "succeeded";
        rooms.error = undefined;
        rooms.pinned = pinnedIds;
        rooms.unpinned = [
          ...pendingCreatedChatIds,
          ...unpinnedIds.filter((id) => !pendingCreatedChatIds.includes(id)),
        ];
        rooms.pendingCreatedChatIds = pendingCreatedChatIds;
        rooms.pagination = {
          pinnedPage: 1,
          unpinnedPage: 1,
          hasMorePinned: pinned.length >= PINNED_CHAT_PAGE_SIZE,
          hasMoreUnpinned: unpinned.length >= UNPINNED_CHAT_PAGE_SIZE,
        };
      })
      .addCase(fetchChatRooms.rejected, (state, action) => {
        const rooms = getRoomState(state, action.meta.arg);
        rooms.status = action.meta.aborted ? "idle" : "failed";
        rooms.error = action.meta.aborted
          ? undefined
          : (action.error.message ?? "Unable to load chats.");
      })
      .addCase(fetchMoreChatRooms.pending, (state, action) => {
        const { repositoryId, list } = action.meta.arg;
        getRoomState(state, repositoryId).loadingMore[list] = true;
      })
      .addCase(fetchMoreChatRooms.fulfilled, (state, action) => {
        const { repositoryId, list, page, count, conversationIds } =
          action.payload;
        const rooms = getRoomState(state, repositoryId);
        rooms.loadingMore[list] = false;
        const target = list === "pinned" ? rooms.pinned : rooms.unpinned;
        for (const id of conversationIds) {
          if (!target.includes(id)) target.push(id);
        }
        if (!rooms.pagination) return;
        const hasMore =
          count >=
          (list === "pinned" ? PINNED_CHAT_PAGE_SIZE : UNPINNED_CHAT_PAGE_SIZE);
        if (list === "pinned") {
          rooms.pagination.pinnedPage = page;
          rooms.pagination.hasMorePinned = hasMore;
        } else {
          rooms.pagination.unpinnedPage = page;
          rooms.pagination.hasMoreUnpinned = hasMore;
        }
      })
      .addCase(fetchMoreChatRooms.rejected, (state, action) => {
        const { repositoryId, list } = action.meta.arg;
        const rooms = getRoomState(state, repositoryId);
        rooms.loadingMore[list] = false;
        if (!action.meta.aborted) {
          rooms.error = action.error.message ?? "Unable to load more chats.";
        }
      })
      .addCase(toggleChatPin.pending, (state, action) => {
        const { chatId, repositoryId, pinned } = action.meta.arg;
        const rooms = getRoomState(state, repositoryId);
        const source = pinned ? rooms.unpinned : rooms.pinned;
        const target = pinned ? rooms.pinned : rooms.unpinned;
        const index = source.indexOf(chatId);
        if (index !== -1) {
          source.splice(index, 1);
          target.unshift(chatId);
        }
      })
      .addCase(toggleChatPin.rejected, (state, action) => {
        const { chatId, repositoryId, pinned } = action.meta.arg;
        const rooms = getRoomState(state, repositoryId);
        const source = pinned ? rooms.pinned : rooms.unpinned;
        const target = pinned ? rooms.unpinned : rooms.pinned;
        const index = source.indexOf(chatId);
        if (index !== -1) {
          source.splice(index, 1);
          target.unshift(chatId);
        }
      })
      .addCase(deleteChat.fulfilled, (state, action) => {
        const { id, repositoryId } = action.meta.arg.conversation;
        const rooms = getRoomState(state, repositoryId);
        rooms.pinned = rooms.pinned.filter((chatId) => chatId !== id);
        rooms.unpinned = rooms.unpinned.filter((chatId) => chatId !== id);
        rooms.pendingCreatedChatIds = rooms.pendingCreatedChatIds.filter(
          (chatId) => chatId !== id,
        );
      });
  },
});

export const { addRecentChatRoom } = chatRoomsSlice.actions;

export default chatRoomsSlice.reducer;
