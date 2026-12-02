"use client";

import { useEffect, useState } from "react";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  type ApiResponse,
  type EvaluationCategory,
  type PaginatedReportResponse,
} from "./evaluation-data";
import { QueryEvaluationDetails } from "./QueryEvaluationDetails";
import { ReportPagination } from "./ReportPagination";

export function PaginatedReportContent({
  reportId,
  category,
  isOpen,
}: {
  reportId: string;
  category: EvaluationCategory;
  isOpen: boolean;
}) {
  const [page, setPage] = useState(1);
  const [loadedPages, setLoadedPages] = useState<
    Record<number, PaginatedReportResponse>
  >({});
  const [loadError, setLoadError] = useState<{
    page: number;
    message: string;
  } | null>(null);
  const pageData = loadedPages[page];
  const error = loadError?.page === page ? loadError.message : null;

  useEffect(() => {
    if (!isOpen || loadedPages[page]) return;

    const controller = new AbortController();
    async function loadReportPage() {
      try {
        const response = await fetch(
          `/api/eval/report/${category.apiCategory}/${encodeURIComponent(reportId)}/${page}`,
          { cache: "force-cache", signal: controller.signal },
        );
        const result = (await response.json()) as ApiResponse<
          PaginatedReportResponse | null
        > & { detail?: string };

        if (!response.ok || !result.data) {
          throw new Error(
            result.detail ?? `Unable to load page ${page} of ${reportId}.`,
          );
        }

        const pageResult = result.data;
        if (!pageResult) {
          throw new Error(`The report page ${page} for ${reportId} was empty.`);
        }
        setLoadedPages((current) => ({ ...current, [page]: pageResult }));
        setLoadError(null);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setLoadError({
          page,
          message:
            requestError instanceof Error
              ? requestError.message
              : `Unable to load page ${page} of ${reportId}.`,
        });
      }
    }

    void loadReportPage();
    return () => controller.abort();
  }, [category.apiCategory, isOpen, loadedPages, page, reportId]);

  const totalPages = pageData
    ? Math.max(1, Math.ceil(pageData.total / pageData.limit))
    : 1;

  return (
    <div className="space-y-4 pb-4">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isOpen && !pageData && !error && (
        <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          Loading report page…
        </div>
      )}

      {pageData && (
        <>
          <p className="text-xs text-muted-foreground">
            Showing {pageData.offset + 1}–
            {Math.min(pageData.offset + pageData.items.length, pageData.total)}{" "}
            of {pageData.total} records
          </p>
          <div className="space-y-4">
            {pageData.items.map((item, index) => (
              <Card
                key={`${pageData.offset + index}-${"dataset_index" in item ? item.dataset_index : item.query}`}
                size="sm"
              >
                <CardContent className="space-y-4">
                  <h3 className="text-sm font-semibold">
                    Query {pageData.offset + index + 1}
                  </h3>
                  <QueryEvaluationDetails item={item} />
                </CardContent>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <ReportPagination
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </div>
  );
}
