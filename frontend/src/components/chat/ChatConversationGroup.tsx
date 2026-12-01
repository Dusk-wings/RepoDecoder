"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
} from "@/components/ui/sidebar";
import type { Conversation } from "./types";
import { Spinner } from "../ui/spinner";

type ChatConversationGroupProps = {
  title: string;
  label: string;
  conversations: Conversation[];
  isLoading: boolean;
  skeletonCount: number;
  emptyMessage: string;
  hasMore: boolean;
  isLoadingMore: boolean;
  isStreaming: boolean;
  loadMoreLabel: string;
  onLoadMore: () => void;
  renderConversation: (conversation: Conversation) => ReactNode;
};

export function ChatConversationGroup({
  title,
  label,
  conversations,
  isLoading,
  skeletonCount,
  emptyMessage,
  hasMore,
  isLoadingMore,
  isStreaming,
  loadMoreLabel,
  onLoadMore,
  renderConversation,
}: ChatConversationGroupProps) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{title}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu aria-label={label}>
          {isLoading ? (
            <div className="flex flex-col gap-1">
              {Array.from({ length: skeletonCount }).map((_, index) => (
                <div
                  key={index}
                  className="h-7 w-full animate-pulse rounded-full bg-accent"
                />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <p className="px-2 py-2 text-sm text-muted-foreground">
              {emptyMessage}
            </p>
          ) : (
            conversations.map(renderConversation)
          )}
        </SidebarMenu>
        {hasMore && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-1 h-8 w-full justify-start text-muted-foreground"
            disabled={isStreaming || isLoadingMore}
            onClick={onLoadMore}
          >
            {isLoadingMore ? (
              <span className="flex items-center justify-center gap-2">
                <Spinner />
                <span>Loading ...</span>
              </span>
            ) : (
              loadMoreLabel
            )}
          </Button>
        )}
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
