import { proxyBackendRequest } from "@/lib/backend-api";

const reportCategories = new Set(["Generation", "Retrieval", "Embedding"]);

export async function GET(
  request: Request,
  {
    params,
  }: { params: Promise<{ reportFor: string; reportId: string; page: string }> },
) {
  const { reportFor, reportId, page } = await params;
  const pageNumber = Number(page);
  if (
    !reportCategories.has(reportFor) ||
    !Number.isInteger(pageNumber) ||
    pageNumber < 1
  ) {
    return Response.json({ detail: "Invalid evaluation report request." }, { status: 400 });
  }

  return proxyBackendRequest(
    `/eval/report/${reportFor}/${encodeURIComponent(reportId)}/${pageNumber}`,
    {
      method: "GET",
      signal: request.signal,
    },
    {
      cacheControl: "private, max-age=300",
    },
  );
}
