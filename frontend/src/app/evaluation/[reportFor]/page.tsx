import { Suspense } from "react";
import { EvaluationReportContent } from "@/components/evaluation/EvaluationReportContent";
import { Spinner } from "@/components/ui/spinner";

export default function EvaluationReportPage() {
  return (
    <Suspense fallback={<EvaluationPageFallback />}>
      <EvaluationReportContent />
    </Suspense>
  );
}

function EvaluationPageFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background text-foreground">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        Loading evaluation reports…
      </div>
    </main>
  );
}
