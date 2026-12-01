import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function LoginAuthGuard({ children }: { children: React.ReactNode }) {
  let shouldRedirectToChat = false;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      console.error("Unable to verify the authentication-page user", error);
    } else if (user && !user.is_anonymous) {
      shouldRedirectToChat = true;
    }
  } catch (e) {
    console.error("Unexpected auth guard error:", e);
  }

  if (shouldRedirectToChat) {
    redirect("/chat");
  }

  return <>{children}</>;
}