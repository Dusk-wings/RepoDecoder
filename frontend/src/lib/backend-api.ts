import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type BackendProxyOptions = {
  cacheControl?: string;
};

export function getBackendUrl(path: string) {
  const baseUrl = process.env.BACKEND_API_URL ?? "http://127.0.0.1:8000";
  return `${baseUrl.replace(/\/+$/, "")}${path}`;
}

export async function proxyBackendRequest(
  path: string,
  init: RequestInit,
  options: BackendProxyOptions = {},
): Promise<Response> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    console.error("Unable to authenticate backend request:", userError);
    return NextResponse.json(
      { detail: "Unable to verify your session." },
      { status: 401 },
    );
  }

  if (!user) {
    return NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 },
    );
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    console.error("Unable to retrieve backend request token:", sessionError);
    return NextResponse.json(
      { detail: "Unable to verify your session." },
      { status: 401 },
    );
  }

  if (!session) {
    return NextResponse.json(
      { detail: "Authentication required." },
      { status: 401 },
    );
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.access_token}`);

  try {
    const response = await fetch(getBackendUrl(path), {
      ...init,
      headers,
      cache: "no-store",
    });

    const responseHeaders = new Headers();
    const contentType = response.headers.get("content-type");
    if (contentType) responseHeaders.set("content-type", contentType);
    responseHeaders.set(
      "cache-control",
      response.ok && options.cacheControl
        ? `${options.cacheControl}, no-transform`
        : "no-store, no-transform",
    );

    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error) {
    if (init.signal?.aborted) {
      return new Response(null, { status: 499 });
    }

    console.error("Backend request failed:", error);
    return NextResponse.json(
      { detail: "The backend service is unavailable." },
      { status: 502 },
    );
  }
}
