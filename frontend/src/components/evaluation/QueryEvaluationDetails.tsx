import type { ReactNode } from "react";
import {
  type GenerationQueryItem,
  type PerQueryEvaluation,
  type RetrievalQueryItem,
} from "./evaluation-data";

const generationMetrics = [
  "correctness",
  "faithfulness",
  "completeness",
  "answerability",
] as const;

const retrievalMetricLabels = [
  ["hit_rate", "Hit rate"],
  ["precision", "Precision"],
  ["recall", "Recall"],
  ["mrr", "MRR"],
  ["map", "MAP"],
] as const;

function isGenerationItem(
  item: PerQueryEvaluation,
): item is GenerationQueryItem {
  return "dataset_index" in item;
}

function formatScore(score: number) {
  return `${(score * 100).toFixed(1)}%`;
}

function DetailField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </h4>
      <div className="whitespace-pre-wrap break-words leading-relaxed">
        {children}
      </div>
    </div>
  );
}

function RetrievalQueryDetails({ item }: { item: RetrievalQueryItem }) {
  return (
    <div className="space-y-4">
      <DetailField label="Query">{item.query}</DetailField>
      <DetailField label="Ground-truth answer">
        {item.ground_truth_answer}
      </DetailField>
      <div className="grid gap-4 sm:grid-cols-2">
        <DetailField label="Relevant IDs">
          {item.true_relevant_ids.length
            ? item.true_relevant_ids.join(", ")
            : "None"}
        </DetailField>
        <DetailField label="Retrieved IDs">
          {item.retrieved_ids.length ? item.retrieved_ids.join(", ") : "None"}
        </DetailField>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {retrievalMetricLabels.map(([key, label]) => (
          <div key={key} className="rounded-md bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 font-medium">
              {formatScore(item.metrics[key])}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function GenerationQueryDetails({ item }: { item: GenerationQueryItem }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>Dataset item {item.dataset_index}</span>
        {item.top_chunk !== null && <span>Chunks used: {item.top_chunk}</span>}
        {item.evaluation_model && (
          <span>Evaluation model: {item.evaluation_model}</span>
        )}
      </div>
      <DetailField label="Query">{item.query}</DetailField>
      <DetailField label="Ground-truth answer">
        {item.ground_truth_answer}
      </DetailField>
      <DetailField label="Generated answer">
        {item.generated_answer}
      </DetailField>
      <div className="grid gap-3 sm:grid-cols-2">
        {generationMetrics.map((metric) => (
          <div key={metric} className="space-y-2 rounded-md bg-muted/50 p-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-sm font-medium capitalize">{metric}</h4>
              <span className="text-sm font-medium">
                {item.scores[metric].toFixed(1)} / 2
              </span>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {item.evaluation[metric].reason}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QueryEvaluationDetails({
  item,
}: {
  item: PerQueryEvaluation;
}) {
  return isGenerationItem(item) ? (
    <GenerationQueryDetails item={item} />
  ) : (
    <RetrievalQueryDetails item={item} />
  );
}
