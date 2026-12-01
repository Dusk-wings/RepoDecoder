import type { ChatMessage, ChatSource, ChatToolCall } from "./types";

export function parseHistoryErrors(value: unknown): string[] {
  if (typeof value === "string") {
    return [userFacingError(undefined, value)];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item) =>
      typeof item === "string"
        ? [userFacingError(undefined, item)]
        : isRecord(item)
          ? [userFacingError(undefined, item)]
          : [],
    );
  }
  return isRecord(value) ? [userFacingError(undefined, value)] : [];
}

export function parseHistoryTools(value: unknown): ChatToolCall[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item): ChatToolCall[] => {
    if (typeof item === "string") return [{ name: item, argument: "" }];
    if (!isRecord(item)) return [];

    const name =
      typeof item.tool_name === "string"
        ? item.tool_name
        : typeof item.name === "string"
          ? item.name
          : null;
    if (!name) return [];

    const argument = item.tool_input ?? item.argument;
    return [
      {
        name,
        argument:
          typeof argument === "string"
            ? argument
            : argument === undefined
              ? ""
              : JSON.stringify(argument, null, 2),
      },
    ];
  });
}

export function parseHistorySources(value: unknown): ChatSource[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((item): ChatSource[] => {
    if (!isRecord(item)) return [];
    return [
      {
        file_id:
          typeof item.file_id === "string" ? item.file_id : null,
        file_name:
          typeof item.file_name === "string" ? item.file_name : undefined,
      },
    ];
  });
}

export function parseHistoryItem(value: unknown): ChatMessage[] {
  if (
    !isRecord(value) ||
    typeof value.conversation_id !== "string" ||
    typeof value.query !== "string" ||
    (typeof value.response !== "string" && value.response !== null)
  ) {
    throw new Error("The backend returned an invalid conversation.");
  }

  const ratingValue =
    typeof value.status === "string"
      ? value.status.toLowerCase().split(".").pop()
      : undefined;
  const userMessage: ChatMessage = {
    id: `${value.conversation_id}:query`,
    role: "user",
    content: value.query,
  };
  const assistantMessage: ChatMessage = {
    id: `${value.conversation_id}:response`,
    role: "assistant",
    content: value.response ?? "",
    status: "complete",
    conversationId: value.conversation_id,
    rating:
      ratingValue === "like" || ratingValue === "dislike"
        ? ratingValue
        : "none",
    tools: parseHistoryTools(value.tool),
    errors: parseHistoryErrors(value.error),
    sources: parseHistorySources(value.sources),
  };

  return [userMessage, assistantMessage];
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function responseError(response: Response) {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  return userFacingError(response.status, body);
}

function extractErrorMessage(value: unknown): string | null {
  if (typeof value === "string") {
    const message = value.trim();
    if (!message) return null;

    try {
      const parsed: unknown = JSON.parse(message);
      if (isRecord(parsed) || Array.isArray(parsed)) {
        return extractErrorMessage(parsed);
      }
    } catch {
      return message;
    }

    return message;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const message = extractErrorMessage(item);
      if (message) return message;
    }
    return null;
  }

  if (isRecord(value)) {
    for (const key of ["message", "detail", "error"]) {
      const message = extractErrorMessage(value[key]);
      if (message) return message;
    }
  }

  return null;
}

export function userFacingError(statusCode: number | undefined, value: unknown) {
  const message = extractErrorMessage(value);
  const normalized = message?.toLowerCase();
  if (
    normalized?.includes(
      "maximum chat room creation count reached, please login for more usage",
    )
  ) {
    return "You’ve reached the 5-chat limit for anonymous accounts. Sign in to create more chats.";
  }
  if (
    normalized?.includes(
      "maximum chat room creation count reached for repo",
    )
  ) {
    return "This repository has reached its 20-chat limit. Delete existing chats to create a new one.";
  }
  if (
    normalized?.includes(
      "anonymous rate limit exceeded. please sign in for higher limits.",
    )
  ) {
    return "You’ve reached the request limit for anonymous accounts. Sign in for higher limits, or try again later.";
  }
  if (normalized?.includes("rate limit exceeded. please try again later.")) {
    return "You’ve reached the request limit for your account. Please try again later.";
  }
  if (
    normalized?.includes(
      "anonymous users can associate up to 2 repositories",
    )
  ) {
    return "Anonymous accounts can connect up to 2 repositories. Remove an existing repository or sign in to add another.";
  }

  if (statusCode === 429) {
    return "Your request couldn’t be processed because you’ve reached the rate limit. Please try again later.";
  }
  if (!message || !normalized) return "Something went wrong. Please try again.";

  if (normalized.includes("system overloaded")) {
    return "The service is overloaded and can’t generate more responses today. Please try again later.";
  }
  if (
    normalized === "internal server error" ||
    normalized === "an unexpected streaming error occurred."
  ) {
    return "Something went wrong. Please try again.";
  }

  return message;
}

