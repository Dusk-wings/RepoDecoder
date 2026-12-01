"use client";

import { useState } from "react";
import { MoreHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Repository } from "./types";

type RepositorySelectorProps = {
  repositories: Repository[];
  selectedRepositoryId: string;
  disabled: boolean;
  isAnonymous: boolean;
  onSelectRepository: (repositoryId: string) => void;
  onDeleteRepository: (repositoryId: string) => Promise<void>;
};

export function RepositorySelector({
  repositories,
  selectedRepositoryId,
  disabled,
  isAnonymous,
  onSelectRepository,
  onDeleteRepository,
}: RepositorySelectorProps) {
  const [manageOpen, setManageOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Repository | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function confirmDeleteRepository() {
    if (!deleteTarget || isDeleting) return;

    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteRepository(deleteTarget.id);
      setDeleteTarget(null);
      setManageOpen(false);
    } catch (error) {
      console.error("Unable to delete repository:", error);
      setDeleteError(
        typeof error === "string"
          ? error
          : error instanceof Error
            ? error.message
            : "Unable to delete repository.",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <Select
          value={selectedRepositoryId}
          onValueChange={onSelectRepository}
          disabled={disabled || repositories.length === 0}
        >
          <SelectTrigger aria-label="Select repository" className="h-8 min-w-0 flex-1">
            <SelectValue placeholder="Choose a repository" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Repositories</SelectLabel>
              {repositories.map((repository) => (
                <SelectItem
                  key={repository.id}
                  value={repository.id}
                  disabled={repository.status.toUpperCase() !== "COMPLETED"}
                >
                  {repository.name}
                  {repository.status.toUpperCase() !== "COMPLETED" &&
                    ` (${repository.status.toLowerCase()})`}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {!isAnonymous && (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label="Manage repositories"
            title="Manage repositories"
            onClick={() => setManageOpen(true)}
            disabled={disabled || repositories.length === 0}
          >
            <MoreHorizontal />
          </Button>
        )}
      </div>

      {!isAnonymous && (
        <Dialog
          open={manageOpen}
          onOpenChange={(open) => {
            if (!open && isDeleting) return;
            setManageOpen(open);
            if (!open) {
              setDeleteTarget(null);
              setDeleteError(null);
            }
          }}
        >
          <DialogContent
            closeButtonDisabled={isDeleting}
            onEscapeKeyDown={(event) => {
              if (isDeleting) event.preventDefault();
            }}
            onPointerDownOutside={(event) => {
              if (isDeleting) event.preventDefault();
            }}
            onInteractOutside={(event) => {
              if (isDeleting) event.preventDefault();
            }}
          >
            {deleteTarget ? (
              <>
                <DialogHeader>
                  <DialogTitle>Delete this repository?</DialogTitle>
                  <DialogDescription>
                    {`“${deleteTarget.name}” will be removed from your repositories. This action cannot be undone.`}
                  </DialogDescription>
                </DialogHeader>
                {deleteError && (
                  <p role="alert" className="text-sm text-destructive">
                    {deleteError}
                  </p>
                )}
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDeleteTarget(null);
                      setDeleteError(null);
                    }}
                    disabled={isDeleting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={confirmDeleteRepository}
                    disabled={isDeleting}
                  >
                    {isDeleting ? "Deleting…" : "Delete repository"}
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <>
                <DialogHeader>
                  <DialogTitle>Manage repositories</DialogTitle>
                  <DialogDescription>
                    Select a repository from the sidebar, or remove one from
                    your account.
                  </DialogDescription>
                </DialogHeader>
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {repositories.map((repository) => (
                    <div
                      key={repository.id}
                      className="flex items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {repository.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {repository.status.toLowerCase()}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(repository);
                        }}
                        disabled={disabled}
                      >
                        <Trash2 />
                        Delete
                      </Button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
