import { NextResponse } from "next/server";

import { proxyBackendRequest } from "@/lib/backend-api";

export async function PUT(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { detail: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  return proxyBackendRequest("/chat-room/edit-name", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: request.signal,
  });
}
