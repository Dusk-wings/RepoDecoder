import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider } from "@/components/ui/sidebar";
import { createClient } from "@/lib/supabase/server";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ReduxProvider } from "@/store/ReduxProvider";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import React from "react";

export const instant = false;

export default async function layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    console.error("Unable to verify the chat user:", error);
    redirect("/login");
  }

  if (!user) {
    redirect("/login");
  }

  return (
    <React.Suspense>
      <main className="h-dvh min-h-120 overflow-hidden bg-background text-foreground">
        <ReduxProvider>
          <TooltipProvider>
            <SidebarProvider className="h-full min-h-0 overflow-hidden">
              <ChatSidebar
                accountProfile={
                  user
                    ? {
                        id: user.id,
                        email: user.email ?? null,
                        isAnonymous: Boolean(user.is_anonymous),
                        userMetadata: user.user_metadata,
                      }
                    : null
                }
              />
              {children}
            </SidebarProvider>
          </TooltipProvider>
        </ReduxProvider>
      </main>
    </React.Suspense>
  );
}
