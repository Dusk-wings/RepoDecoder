"use client";

import {
  useCallback,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { Monitor, Moon, Settings2, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { signOut } from "@/actions/auth.actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "../ui/separator";
import { Spinner } from "../ui/spinner";

export interface AccountProfileUser {
  id: string;
  email: string | null;
  isAnonymous: boolean;
  userMetadata: Record<string, unknown>;
}

function getMetadataValue(user: AccountProfileUser, ...keys: string[]) {
  for (const key of keys) {
    const value = user.userMetadata[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function getFullName(user: AccountProfileUser) {
  const metadataName = getMetadataValue(user, "full_name", "name");
  if (metadataName) return metadataName;

  const composedName = [
    getMetadataValue(user, "given_name"),
    getMetadataValue(user, "family_name"),
  ]
    .filter(Boolean)
    .join(" ");
  return composedName || user.email?.split("@")[0] || "Account";
}

function getUserName(user: AccountProfileUser) {
  return (
    getMetadataValue(user, "username", "user_name") ??
    user.email?.split("@")[0] ??
    "Account"
  );
}

function getAvatarUrl(user: AccountProfileUser) {
  return getMetadataValue(user, "avatar_url", "picture", "profile_picture");
}

function getAnonymousNameStorageKey(userId: string) {
  return `anonymous-display-name:${userId}`;
}

function getAnonymousNameEventName(userId: string) {
  return `anonymous-display-name-change:${userId}`;
}

function getAnonymousDisplayName(userId: string) {
  try {
    return (
      window.localStorage.getItem(getAnonymousNameStorageKey(userId))?.trim() ||
      "Anonymous"
    );
  } catch {
    return "Anonymous";
  }
}

function subscribeToAnonymousName(userId: string, onChange: () => void) {
  const eventName = getAnonymousNameEventName(userId);
  window.addEventListener(eventName, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(eventName, onChange);
    window.removeEventListener("storage", onChange);
  };
}

async function getResponseError(response: Response) {
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
    ) {
      return body.error;
    }
  } catch {
    return `Unable to save your profile (HTTP ${response.status}).`;
  }
  return `Unable to save your profile (HTTP ${response.status}).`;
}

export function AccountProfile({ user }: { user: AccountProfileUser }) {
  const { setTheme, theme } = useTheme();
  const router = useRouter();
  const subscribe = useCallback(
    (onChange: () => void) => subscribeToAnonymousName(user.id, onChange),
    [user.id],
  );
  const getSnapshot = useCallback(
    () => getAnonymousDisplayName(user.id),
    [user.id],
  );
  const storedAnonymousName = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => "Anonymous",
  );
  const [savedFullName, setSavedFullName] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const displayName = user.isAnonymous
    ? storedAnonymousName
    : (savedFullName ?? getFullName(user));
  const [editedFullName, setEditedFullName] = useState(displayName);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, startSaveTransition] = useTransition();
  const [isNavigating, startNavigationTransition] = useTransition();
  const [isSigningOut, startSignOutTransition] = useTransition();
  const [authNavigationTarget, setAuthNavigationTarget] = useState<
    "login" | "register" | null
  >(null);
  const [signOutConfirmationOpen, setSignOutConfirmationOpen] = useState(false);
  const isDialogLocked = isSaving || isNavigating || isSigningOut;

  function openDialog() {
    setEditedFullName(displayName);
    setError(null);
    setDialogOpen(true);
  }

  function navigateToAuth(destination: "login" | "register") {
    if (isDialogLocked) return;
    setAuthNavigationTarget(destination);
    startNavigationTransition(() => router.push(`/${destination}`));
  }

  function requestSignOut() {
    if (isDialogLocked) return;
    setError(null);
    if (user.isAnonymous) {
      setSignOutConfirmationOpen(true);
      return;
    }
    performSignOut();
  }

  function performSignOut() {
    if (isDialogLocked) return;
    setError(null);
    startSignOutTransition(async () => {
      try {
        const success = await signOut();
        if (success === false) {
          setError("Unable to preform sing out.");
          return;
        }

        setSignOutConfirmationOpen(false);

        router.replace("/login");
        router.refresh();
      } catch (signOutError) {
        console.error("Unable to sign out:", signOutError);
        setError("Unable to sign out.");
      }
    });
  }

  async function saveProfile() {
    if (isDialogLocked) return;

    const fullName = editedFullName.trim();
    if (!fullName) {
      setError("Full name cannot be empty.");
      return;
    }

    setError(null);
    startSaveTransition(async () => {
      try {
        if (user.isAnonymous) {
          window.localStorage.setItem(
            getAnonymousNameStorageKey(user.id),
            fullName,
          );
          window.dispatchEvent(new Event(getAnonymousNameEventName(user.id)));
        } else {
          const response = await fetch("/api/profile", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fullName }),
          });
          if (!response.ok) throw new Error(await getResponseError(response));
        }

        if (!user.isAnonymous) setSavedFullName(fullName);
        setDialogOpen(false);
      } catch (saveError) {
        console.error("Unable to save the account profile:", saveError);
        setError(
          saveError instanceof Error
            ? saveError.message
            : "Unable to save your profile.",
        );
      }
    });
  }

  const avatarUrl = getAvatarUrl(user);
  const userName = getUserName(user);

  return (
    <>
      <Button
        variant="ghost"
        className="h-auto w-full justify-start gap-3 px-2 py-2"
        onClick={openDialog}
        aria-label="Open account settings"
      >
        <Avatar className="size-8">
          {avatarUrl && (
            <AvatarImage
              src={avatarUrl}
              alt={`${displayName} profile picture`}
            />
          )}
          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
            {displayName.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1 text-left">
          <span className="block truncate text-sm font-medium">
            {displayName}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {user.isAnonymous
              ? "Log in or register"
              : (user.email ?? "Email unavailable")}
          </span>
        </span>
        <Settings2 className="size-4 text-muted-foreground" />
      </Button>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!open && isDialogLocked) return;
          setDialogOpen(open);
          if (!open) setError(null);
        }}
      >
        <DialogContent
          showCloseButton={!isDialogLocked}
          onEscapeKeyDown={(event) => {
            if (isDialogLocked) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (isDialogLocked) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (isDialogLocked) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Account Details</DialogTitle>
            <DialogDescription>
              Manage your profile details and appearance preferences.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <Avatar className="size-14">
                {avatarUrl && (
                  <AvatarImage
                    src={avatarUrl}
                    alt={`${displayName} profile picture`}
                  />
                )}
                <AvatarFallback className="text-base">
                  {displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{displayName}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {user.isAnonymous
                    ? "Guest account"
                    : (user.email ?? "Email unavailable")}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-full-name">Full name</Label>
              <Input
                id="profile-full-name"
                autoComplete="name"
                maxLength={200}
                value={editedFullName}
                onChange={(event) => setEditedFullName(event.target.value)}
                disabled={isDialogLocked}
              />
            </div>
            {!user.isAnonymous && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="profile-username">Username</Label>
                  <Input
                    id="profile-username"
                    value={userName}
                    readOnly
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="profile-email">Email</Label>
                  <Input
                    id="profile-email"
                    type="email"
                    value={user.email ?? ""}
                    readOnly
                    disabled
                  />
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label htmlFor="profile-theme">Theme</Label>
              <Select
                value={theme ?? "system"}
                onValueChange={setTheme}
                disabled={isDialogLocked}
              >
                <SelectTrigger id="profile-theme" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">
                    <Sun /> Light
                  </SelectItem>
                  <SelectItem value="dark">
                    <Moon /> Dark
                  </SelectItem>
                  <SelectItem value="system">
                    <Monitor /> System
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {user.isAnonymous && (
              <div className="flex flex-col gap-2">
                <Separator />
                <p className=" text-xs">
                  Your guest data will be saved when you register or log in to
                  your existing account
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => navigateToAuth("login")}
                    disabled={isDialogLocked}
                    aria-busy={isNavigating && authNavigationTarget === "login"}
                  >
                    {isNavigating && authNavigationTarget === "login" ? (
                      <span className="flex items-center justify-center gap-2">
                        <Spinner />
                        Opening…
                      </span>
                    ) : (
                      "Log in"
                    )}
                  </Button>
                  <Button
                    type="button"
                    className="flex-1"
                    onClick={() => navigateToAuth("register")}
                    disabled={isDialogLocked}
                    aria-busy={
                      isNavigating && authNavigationTarget === "register"
                    }
                  >
                    {isNavigating && authNavigationTarget === "register" ? (
                      <span className="flex items-center justify-center gap-2">
                        <Spinner />
                        Opening…
                      </span>
                    ) : (
                      "Register"
                    )}
                  </Button>
                </div>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="destructive"
              className="sm:mr-auto"
              onClick={requestSignOut}
              disabled={isDialogLocked}
              aria-busy={isSigningOut}
            >
              {isSigningOut ? (
                <span className="flex items-center justify-center gap-2">
                  <Spinner />
                  Signing out…
                </span>
              ) : (
                "Sign out"
              )}
            </Button>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={isDialogLocked}
            >
              Cancel
            </Button>
            <Button
              onClick={() => void saveProfile()}
              disabled={isDialogLocked}
            >
              {isSaving ? (
                <span className="flex gap-2 justify-center items-center">
                  <span>
                    <Spinner />
                  </span>
                  Saving…
                </span>
              ) : (
                "Save changes"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={signOutConfirmationOpen}
        onOpenChange={(open) => {
          if (!open && isSigningOut) return;
          setSignOutConfirmationOpen(open);
          if (!open) setError(null);
        }}
      >
        <DialogContent
          showCloseButton={!isSigningOut}
          onEscapeKeyDown={(event) => {
            if (isSigningOut) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (isSigningOut) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (isSigningOut) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Sign out and lose guest data?</DialogTitle>
            <DialogDescription>
              Your guest data will be lost when you sign out. To keep it, log in
              or register first. Do you still want to sign out?
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setSignOutConfirmationOpen(false);
                setError(null);
              }}
              disabled={isSigningOut}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={performSignOut}
              disabled={isSigningOut}
              aria-busy={isSigningOut}
            >
              {isSigningOut ? (
                <span className="flex items-center justify-center gap-2">
                  <Spinner />
                  Signing out…
                </span>
              ) : (
                "Sign out anyway"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
