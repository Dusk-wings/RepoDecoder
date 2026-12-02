import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatScore,
  retrievalMetrics,
  selectedEmbeddingModel,
  selectedRetrievalReport,
  type EvaluationSummary,
  type RetrievalSummary,
} from "./evaluation-data";
import { SelectedApproachNote } from "./SelectedApproachNote";

export function RetrievalComparison({
  reports,
  category,
}: {
  reports: (EvaluationSummary & { summary: RetrievalSummary })[];
  category: "retrieval" | "embedding";
}) {
  const selectedRunId =
    category === "retrieval"
      ? selectedRetrievalReport
      : selectedEmbeddingModel;

  return (
    <div className="space-y-4">
      <SelectedApproachNote category={category} />
      <Card>
        <CardHeader>
          <CardTitle>Metric comparison</CardTitle>
          <CardDescription>
            Compare each run on a shared 0–100% scale.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border">
                  <th className="w-[28%] pb-3 pr-4 text-xs font-medium text-muted-foreground">
                    Report / model
                  </th>
                  {retrievalMetrics.map(({ key, label }) => (
                    <th
                      key={key}
                      className="px-2 pb-3 text-xs font-medium text-muted-foreground"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reports.map(({ run_id, summary }) => {
                  const isSelected = run_id === selectedRunId;

                  return (
                    <tr
                      key={run_id}
                      className={
                        isSelected ? "bg-primary/10" : "transition-colors"
                      }
                    >
                      <th
                        scope="row"
                        className="py-4 pr-4 text-sm font-medium whitespace-normal break-words [overflow-wrap:anywhere]"
                      >
                        <div className="space-y-1">
                          <span>{run_id}</span>
                          {isSelected && (
                            <span className="block text-xs font-semibold text-primary">
                              Current selection
                            </span>
                          )}
                        </div>
                      </th>
                      {retrievalMetrics.map(({ key, label }) => {
                        const score = summary[key];
                        const width = Math.min(100, Math.max(0, score * 100));

                        return (
                          <td key={key} className="px-2 py-4 align-middle">
                            <div
                              className="space-y-1"
                              role="img"
                              aria-label={`${label} for ${run_id}: ${formatScore(score)}`}
                            >
                              <div className="h-2 overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{ width: `${width}%` }}
                                />
                              </div>
                              <p className="text-xs tabular-nums text-muted-foreground">
                                {formatScore(score)}
                              </p>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
