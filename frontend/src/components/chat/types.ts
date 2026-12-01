export type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  status?: "streaming" | "cancelled" | "complete" | "error";
  conversationId?: string;
  rating?: "like" | "dislike" | "none";
  ratingPending?: boolean;
  tools?: ChatToolCall[];
  sources?: ChatSource[];
  errors?: string[];
};

export type ChatToolCall = {
  name: string;
  argument: string;
};

export type ChatSource = {
  file_id?: string | null;
  file_name?: string;
  embed_id?: string;
};

export type Conversation = {
  id: string;
  title: string;
  repositoryId: string;
  pinned: boolean;
  messages: ChatMessage[];
};

export type Repository = {
  id: string;
  name: string;
  url: string;
  status: string;
};

export type PublicRepository = {
  name: string;
  url: string;
  description: string;
};

export type RepositoryAssignmentSource = "url" | "public";

export type StreamEvent = {
  type: string;
  status?: string;
  status_code?: number;
  content?: unknown;
  name?: string;
  argument?: string;
};

export type FeedbackStatus = "like" | "dislike" | "none";
export type ChatRoomListType = "pinned" | "un-pinned";

export type ChatRoomPagination = {
  pinnedPage: number;
  unpinnedPage: number;
  hasMorePinned: boolean;
  hasMoreUnpinned: boolean;
};

export type ConversationHistoryPagination = {
  page: number;
  hasMore: boolean;
};

