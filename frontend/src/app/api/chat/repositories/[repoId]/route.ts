import { proxyBackendRequest } from "@/lib/backend-api";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ repoId: string }> },
) {
  const { repoId } = await params;
  return proxyBackendRequest(
    `/workflow/delete-repo/${encodeURIComponent(repoId)}`,
    {
      method: "DELETE",
      signal: request.signal,
    },
  );
}
