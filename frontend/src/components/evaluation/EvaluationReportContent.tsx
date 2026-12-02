"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  AlertCircle,
  ChartNoAxesCombined,
  ChevronLeft,
  LoaderCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GenerationReports } from "./GenerationReports";
import { RetrievalComparison } from "./RetrievalComparison";
import { FullReportAccordions } from "./FullReportAccordions";
import {
  categories,
  fetchEvaluationReports,
  isGenerationSummary,
  type EvaluationSummary,
  type RetrievalSummary,
} from "./evaluation-data";
import { Spinner } from "../ui/spinner";

export function EvaluationReportContent() {
  const { reportFor } = useParams<{ reportFor: string }>();
  const router = useRouter();
  const [isNavigatingBack, startBackNavigation] = useTransition();
  const category = categories.find(({ slug }) => slug === reportFor);
  const [loadedResult, setLoadedResult] = useState<{
    category: string;
    reports: EvaluationSummary[];
    error: string | null;
  } | null>(null);
  const reports =
    category && loadedResult?.category === category.slug
      ? loadedResult.reports
      : [];
  const error =
    category && loadedResult?.category === category.slug
      ? loadedResult.error
      : null;
  const isLoading = Boolean(
    category && loadedResult?.category !== category.slug,
  );

  useEffect(() => {
    if (!category) return;

    const selectedCategory = category;
    const controller = new AbortController();

    fetchEvaluationReports(selectedCategory, controller.signal)
      .then((categoryReports) => {
        setLoadedResult({
          category: selectedCategory.slug,
          reports: categoryReports,
          error: null,
        });
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        setLoadedResult({
          category: selectedCategory.slug,
          reports: [],
          error:
            loadError instanceof Error
              ? loadError.message
              : "Unable to load evaluation reports.",
        });
      });

    return () => controller.abort();
  }, [category]);

  const retrievalReports = reports.filter(
    (report): report is EvaluationSummary & { summary: RetrievalSummary } =>
      !isGenerationSummary(report.summary),
  );

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="flex h-14 items-center justify-between border-b px-4 sm:px-6">
        <Button
          variant="outline"
          size="sm"
          disabled={isNavigatingBack}
          aria-live="polite"
          onClick={() => {
            startBackNavigation(() => router.push("/chat"));
          }}
        >
          {isNavigatingBack ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <ChevronLeft aria-hidden="true" />
          )}
          {isNavigatingBack ? "Opening chat…" : "Back to chat"}
        </Button>
        <span className="text-sm font-medium">Application evaluation</span>
      </header>

      <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
        <div>
          <h1 className="font-heading text-2xl font-semibold">
            Application evaluation
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review evaluation results by report category.
          </p>
        </div>

        <nav
          aria-label="Evaluation report category"
          className="flex flex-wrap gap-2"
        >
          {categories.map(({ slug, label }) => (
            <Button
              key={slug}
              asChild
              variant={category?.slug === slug ? "default" : "outline"}
            >
              <Link
                href={`/evaluation/${slug}`}
                aria-current={category?.slug === slug ? "page" : undefined}
              >
                {label}
              </Link>
            </Button>
          ))}
        </nav>

        {!category && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            Choose Retrieval, Embedding Models, or Generation to view reports.
          </div>
        )}

        {category && (
          <section
            aria-labelledby="selected-category-title"
            className="space-y-4"
          >
            <div>
              <h2
                id="selected-category-title"
                className="text-xl font-semibold"
              >
                {category.label} reports
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {category.description}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {isLoading ? (
              <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
                <Spinner />
                Loading evaluation reports…
              </div>
            ) : reports.length === 0 && !error ? (
              <Card>
                <CardContent className="flex items-center gap-2 py-5 text-sm text-muted-foreground">
                  <ChartNoAxesCombined className="size-4" />
                  No {category.label.toLowerCase()} reports are available.
                </CardContent>
              </Card>
            ) : category.slug === "generation" ? (
              <GenerationReports reports={reports} />
            ) : retrievalReports.length > 0 ? (
              <RetrievalComparison
                reports={retrievalReports}
                category={category.slug}
              />
            ) : (
              <Card>
                <CardContent className="py-5 text-sm text-muted-foreground">
                  The available reports in this category do not include
                  retrieval metrics to compare.
                </CardContent>
              </Card>
            )}
            {!isLoading && !error && (
              <FullReportAccordions
                key={category.slug}
                category={category}
              />
            )}
          </section>
        )}
      </div>
    </main>
  );
}
