import { syncProfile } from "@/actions/profile.actions";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);

  const code = url.searchParams.get("code");

  const requestedNext = url.searchParams.get("next") ?? "/chat";

  const next =
    requestedNext.startsWith("/") && !requestedNext.startsWith("//")
      ? requestedNext
      : "/chat";

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=oauth", url.origin));
  }

  const response = NextResponse.redirect(new URL(next, url.origin));
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const { error, data } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    console.error("GOOGLE OAUTH CALLBACK FAILED", error ?? "Missing user");
    return NextResponse.redirect(new URL("/login?error=oauth", url.origin));
  }

  await syncProfile(supabase, data.user);
  return response;
}
