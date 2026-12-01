import { useDispatch, useSelector } from "react-redux";

import type { AppDispatch, RootState } from "@/store";
import { deleteChat, renameChat, toggleChatPin } from "@/store/chatSlice";

type UseChatRoomActionsOptions = {
  onError: (message: string) => void;
  onDeleteActiveConversation: (chatId: string) => void;
};

export function useChatRoomActions({
  onError,
  onDeleteActiveConversation,
}: UseChatRoomActionsOptions) {
  const dispatch = useDispatch<AppDispatch>();
  const conversations = useSelector(
    (state: RootState) => state.chat.conversations,
  );
  const pendingChatActions = useSelector(
    (state: RootState) => state.chat.pendingChatActions,
  );

  async function togglePin(chatId: string, previousPinned: boolean) {
    const conversation = conversations.find(({ id }) => id === chatId);
    if (!conversation) return false;

    try {
      await dispatch(
        toggleChatPin({
          chatId,
          repositoryId: conversation.repositoryId,
          pinned: !previousPinned,
          previousPinned,
        }),
      ).unwrap();
      return true;
    } catch (error) {
      onError(error instanceof Error ? error.message : "Unable to update chat pin.");
      return false;
    }
  }

  async function renameConversation(
    chatId: string,
    title: string,
  ): Promise<boolean> {
    const conversation = conversations.find(({ id }) => id === chatId);
    if (!conversation) return false;

    try {
      await dispatch(
        renameChat({
          chatId,
          title,
          previousTitle: conversation.title,
        }),
      ).unwrap();
      return true;
    } catch (error) {
      onError(error instanceof Error ? error.message : "Unable to rename chat.");
      return false;
    }
  }

  async function deleteConversation(
    chatId: string,
  ): Promise<boolean> {
    const index = conversations.findIndex(({ id }) => id === chatId);
    const conversation = conversations[index];
    if (!conversation) return false;

    try {
      await dispatch(deleteChat({ chatId, conversation, index })).unwrap();
      onDeleteActiveConversation(chatId);
      return true;
    } catch (error) {
      onError(error instanceof Error ? error.message : "Unable to delete chat.");
      return false;
    }
  }

  return {
    deleteConversation,
    isDeletingConversation: Object.keys(pendingChatActions).some((chatId) =>
      pendingChatActions[chatId] &&
      conversations.every((conversation) => conversation.id !== chatId),
    ),
    renameConversation,
    togglePin,
  };
}
