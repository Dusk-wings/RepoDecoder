"use client";

import { useState, type SubmitEvent } from "react";
import {
  Check,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  Trash2,
  X,
} from "lucide-react";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { cn } from "cn";
import type { Conversation } from "./types";

type ChatConversationRowProps = {
  conversation: Conversation;
  isActive: boolean;
  isPending: boolean;
  onSelect: () => void;
  onTogglePin: (id: string, pinned: boolean) => Promise<boolean>;
  onRename: (id: string, title: string) => Promise<boolean>;
  onDelete: (id: string) => void;
};

export function ChatConversationRow({
  conversation,
  isActive,
  isPending,
  onSelect,
  onTogglePin,
  onRename,
  onDelete,
}: ChatConversationRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editingName, setEditingName] = useState(conversation.title);
  const [isSavingName, setIsSavingName] = useState(false);

  function beginRename() {
    setEditingName(conversation.title);
    setIsEditing(true);
  }

  async function saveRename(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = editingName.trim();
    if (title.length < 3 || isSavingName) return;

    setIsSavingName(true);
    try {
      if (!(await onRename(conversation.id, title))) return;
      setIsEditing(false);
    } finally {
      setIsSavingName(false);
    }
  }

  if (isEditing) {
    return (
      <SidebarMenuItem>
        <form onSubmit={saveRename} className="flex w-full items-center gap-1">
          <Input
            aria-label="Chat name"
            autoFocus
            value={editingName}
            onChange={(event) => setEditingName(event.target.value)}
            disabled={isSavingName}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                setIsEditing(false);
              }
            }}
            className="h-8 min-w-0 px-2"
          />
          <Button
            type="submit"
            variant="ghost"
            size="icon-sm"
            aria-label="Save chat name"
            disabled={editingName.trim().length < 3 || isSavingName}
          >
            <Check />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Cancel renaming chat"
            onClick={() => setIsEditing(false)}
            disabled={isSavingName}
          >
            <X />
          </Button>
        </form>
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem className="group/chat-row relative">
      <SidebarMenuButton
        isActive={isActive}
        onClick={onSelect}
        tooltip={conversation.title}
        className="min-w-0 pr-10"
      >
        <MessageSquare />
        <span>{conversation.title}</span>
      </SidebarMenuButton>
      <DropdownMenuPrimitive.Root>
        <DropdownMenuPrimitive.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={`Options for ${conversation.title}`}
            disabled={isPending}
            className="absolute right-1 top-1 z-10"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuPrimitive.Trigger>
        <DropdownMenuPrimitive.Portal>
          <DropdownMenuPrimitive.Content
            align="end"
            side="right"
            sideOffset={4}
            className="z-50 min-w-36 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md outline-none"
          >
            <DropdownMenuPrimitive.Item
              disabled={isPending}
              onSelect={() => {
                void onTogglePin(conversation.id, conversation.pinned);
              }}
              className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
            >
              <Pin
                className={cn("size-4", conversation.pinned && "fill-current")}
              />
              {conversation.pinned ? "Unpin chat" : "Pin chat"}
            </DropdownMenuPrimitive.Item>
            <DropdownMenuPrimitive.Separator className="my-1 h-px bg-border" />
            <DropdownMenuPrimitive.Item
              disabled={isPending}
              onSelect={beginRename}
              className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
            >
              <Pencil className="size-4" />
              Rename
            </DropdownMenuPrimitive.Item>
            <DropdownMenuPrimitive.Item
              disabled={isPending}
              onSelect={() => onDelete(conversation.id)}
              className="flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm text-destructive outline-none data-highlighted:bg-destructive/10 data-highlighted:text-destructive"
            >
              <Trash2 className="size-4" />
              Delete
            </DropdownMenuPrimitive.Item>
          </DropdownMenuPrimitive.Content>
        </DropdownMenuPrimitive.Portal>
      </DropdownMenuPrimitive.Root>
    </SidebarMenuItem>
  );
}
