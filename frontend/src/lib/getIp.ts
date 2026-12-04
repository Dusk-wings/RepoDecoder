import { headers } from "next/headers";
import { NextRequest } from "next/server";

const CLIENT_IP_HEADER = process.env.CLIENT_IP_HEADER;

function getIpFromHeaders(requestHeaders: Headers) {
  if (!CLIENT_IP_HEADER) {
    throw new Error("CLIENT_IP_HEADER is not configured");
  }

  const ip = requestHeaders.get(CLIENT_IP_HEADER)?.trim();

  if (ip) return ip;
  if (process.env.NODE_ENV !== "production") return "127.0.0.1";

  throw new Error("Unable to identify client IP");
}

export function getClientIp(request: NextRequest) {
  return getIpFromHeaders(request.headers);
}

export async function getClientIpHeader(): Promise<string> {
  const headersList = await headers();

  return getIpFromHeaders(headersList);
}
