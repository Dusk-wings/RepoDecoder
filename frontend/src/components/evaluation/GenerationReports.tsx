import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  isGenerationSummary,
  type EvaluationSummary,
} from "./evaluation-data";

const chunksByReport: Record<string, number> = {
  "Generation Report Gemini": 20,
  "Generation Report GPT-OSS-20B": 8,
};

export function GenerationReports({
  reports,
}: {
  reports: EvaluationSummary[];
}) {
  return (
    <>
      <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
        Generation scores use a 0–2 scale: 0 represents the worst result, 1
        represents okay, and 2 represents perfect.
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Generation reports</CardTitle>
          <CardDescription>
            Expand a full report below to view query results and chunk counts.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {reports.map(({ run_id, summary }) => {
            const chunksUsed = chunksByReport[run_id];

            return (
              <article
                key={run_id}
                className="space-y-4 py-5 first:pt-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <h3 className="break-words font-medium [overflow-wrap:anywhere]">
                    {run_id}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm text-muted-foreground">
                      {summary.total_queries} queries
                      {isGenerationSummary(summary)
                        ? ` · ${summary.scored_queries} scored`
                        : ` · top ${summary.top_k}`}
                    </p>
                    {chunksUsed !== undefined && (
                      <span className="rounded-full border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs font-medium text-primary">
                        {chunksUsed} chunks used per query
                      </span>
                    )}
                  </div>
                </div>
                {isGenerationSummary(summary) && (
                  <>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {Object.entries(summary.average_scores).map(
                        ([metric, score]) => (
                          <div
                            key={metric}
                            className="rounded-md bg-muted/50 p-3"
                          >
                            <p className="text-xs capitalize text-muted-foreground">
                              {metric}
                            </p>
                            <p className="mt-1 font-medium">
                              {score.toFixed(1)} / 2
                            </p>
                          </div>
                        ),
                      )}
                    </div>
                    {summary.evaluation_model && (
                      <p className="text-xs text-muted-foreground">
                        Evaluation model: {summary.evaluation_model}
                      </p>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </CardContent>
      </Card>
    </>
  );
}
