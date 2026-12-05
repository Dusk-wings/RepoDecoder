"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type {
  PublicRepository,
  RepositoryAssignmentSource,
} from "./types";

type RepositoryPickerProps = {
  publicRepositories: PublicRepository[];
  assignedRepositoryUrls: string[];
  isAnonymous: boolean;
  repositoryCount: number;
  isLoading: boolean;
  isSaving: boolean;
  addingRepositorySource: RepositoryAssignmentSource | null;
  addingRepositoryUrl: string | null;
  repoUrl: string;
  error: string | null;
  onRepoUrlChange: (value: string) => void;
  onAssign: (url: string, source: RepositoryAssignmentSource) => void;
};

export function RepositoryPicker({
  publicRepositories,
  assignedRepositoryUrls,
  isAnonymous,
  repositoryCount,
  isLoading,
  isSaving,
  addingRepositorySource,
  addingRepositoryUrl,
  repoUrl,
  error,
  onRepoUrlChange,
  onAssign,
}: RepositoryPickerProps) {
  const anonymousLimitReached = isAnonymous && repositoryCount >= 2;
  const assignedUrls = new Set(
    assignedRepositoryUrls.map((url) => url.replace(/\/+$/, "")),
  );
  const normalizedAddingUrl = addingRepositoryUrl?.replace(/\/+$/, "");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 p-1">
      <div className="shrink-0">
        <h2 className="text-lg font-semibold">Choose a repository</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Select a public repository to start chatting with its code.
          {isAnonymous &&
            ` Guest accounts can add up to 2 repositories (${repositoryCount}/2).`}
        </p>
      </div>

      {!isAnonymous && (
        <form
          className="flex shrink-0 flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            onAssign(repoUrl, "url");
          }}
        >
          <label htmlFor="repository-url" className="text-sm font-medium">
            Add a GitHub repository
          </label>
          <div className="flex gap-2">
            <Input
              id="repository-url"
              type="url"
              placeholder="https://github.com/owner/repository"
              value={repoUrl}
              onChange={(event) => onRepoUrlChange(event.target.value)}
              disabled={isSaving}
            />
            <Button type="submit" disabled={!repoUrl.trim() || isSaving}>
              {addingRepositorySource === "url" ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner />
                  Adding…
                </span>
              ) : (
                "Add"
              )}
            </Button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="shrink-0 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col space-y-2">
        <h3 className="text-sm font-medium">Available public repositories</h3>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">
              Loading public repositories…
            </p>
          ) : publicRepositories.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No public repositories are currently available.
            </p>
          ) : (
            <div className="space-y-2">
              {publicRepositories.map((repository) => {
                const normalizedUrl = repository.url.replace(/\/+$/, "");
                const alreadyAssigned = assignedUrls.has(normalizedUrl);
                const isAddingThisRepository =
                  addingRepositorySource === "public" &&
                  normalizedAddingUrl === normalizedUrl;
                return (
                  <div
                    key={repository.url}
                    className="flex items-center justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {repository.name}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {repository.description}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={alreadyAssigned ? "outline" : "default"}
                      disabled={
                        alreadyAssigned || anonymousLimitReached || isSaving
                      }
                      onClick={() => onAssign(repository.url, "public")}
                    >
                      {alreadyAssigned ? (
                        "Added"
                      ) : isAddingThisRepository ? (
                        <span className="inline-flex items-center gap-2">
                          <Spinner />
                          Adding…
                        </span>
                      ) : (
                        "Select"
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {anonymousLimitReached && (
        <p className="shrink-0 text-xs text-muted-foreground">
          You’ve reached the guest repository limit. Log in to add more.
        </p>
      )}
    </div>
  );
}

