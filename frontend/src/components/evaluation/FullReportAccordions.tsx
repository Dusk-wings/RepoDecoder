"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type {
  ApiResponse,
  EvaluationCategory,
} from "./evaluation-data";
import { PaginatedReportContent } from "./PaginatedReportContent";

export function FullReportAccordions({
  category,
}: {
  category: EvaluationCategory;
}) {
  const [reportIds, setReportIds] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openReports, setOpenReports] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadReportNames() {
      try {
        const response = await fetch(`/api/eval/${category.apiCategory}`, {
          cache: "force-cache",
          signal: controller.signal,
        });
        const result = (await response.json()) as ApiResponse<string[]> & {
          detail?: string;
        };

        if (!response.ok || !result.data) {
          throw new Error(
            result.detail ??
              `Unable to load ${category.label.toLowerCase()} report names.`,
          );
        }

        setReportIds(result.data);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load report names.",
        );
      }
    }

    void loadReportNames();
    return () => controller.abort();
  }, [category]);

  return (
    <section className="space-y-3" aria-labelledby="full-reports-title">
      <div>
        <h2 id="full-reports-title" className="text-xl font-semibold">
          Full reports
        </h2>
        <p className="text-sm text-muted-foreground">
          Expand a report to browse all query records.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}
      {reportIds === null && !error && (
        <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          Loading report list…
        </div>
      )}
      {reportIds?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No reports are available for this category.
        </p>
      )}
      {reportIds && reportIds.length > 0 && (
        <Accordion
          type="multiple"
          value={openReports}
          onValueChange={setOpenReports}
          className="rounded-xl border px-4"
        >
          {reportIds.map((reportId) => (
            <AccordionItem key={reportId} value={reportId}>
              <AccordionTrigger className="gap-3">
                <span className="break-words [overflow-wrap:anywhere]">
                  {reportId}
                </span>
              </AccordionTrigger>
              <AccordionContent>
                <PaginatedReportContent
                  reportId={reportId}
                  category={category}
                  isOpen={openReports.includes(reportId)}
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </section>
  );
}
