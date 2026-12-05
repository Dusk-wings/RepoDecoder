import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";

export async function LoginAuthGuard({ children }: { children: React.ReactNode }) {
  await connection();

  let shouldRedirectToChat = false;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      console.error("Unable to verify the authentication-page user");
    } else if (user && !user.is_anonymous) {
      shouldRedirectToChat = true;
    }
  } catch (e) {
    console.error("Unexpected auth guard error");
  }

  if (shouldRedirectToChat) {
    redirect("/chat");
  }

  return <>{children}</>;
}