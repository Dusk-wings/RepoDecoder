import { NextResponse } from "next/server";
import { proxyBackendRequest } from "@/lib/backend-api";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { detail: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  return proxyBackendRequest("/chat/completion", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/x-ndjson",
    },
    body: JSON.stringify(body),
    signal: request.signal,
  });
}
