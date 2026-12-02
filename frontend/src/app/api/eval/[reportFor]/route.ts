import { proxyBackendRequest } from "@/lib/backend-api";

const reportCategories = new Set(["Generation", "Retrieval", "Embedding"]);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ reportFor: string }> },
) {
  const { reportFor } = await params;
  if (!reportCategories.has(reportFor)) {
    return Response.json(
      { detail: "Invalid evaluation category." },
      { status: 400 },
    );
  }

  return proxyBackendRequest(
    `/eval/${reportFor}`,
    {
      method: "GET",
      signal: request.signal,
    },
    {
      cacheControl: "private, max-age=300",
    },
  );
}
