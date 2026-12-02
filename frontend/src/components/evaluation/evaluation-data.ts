export type GenerationSummary = {
  total_queries: number;
  scored_queries: number;
  average_scores: {
    correctness: number;
    faithfulness: number;
    completeness: number;
    answerability: number;
  };
  evaluation_model: string | null;
};

export type RetrievalSummary = {
  total_queries: number;
  top_k: number;
  mean_hit_rate: number;
  mean_precision: number;
  mean_recall: number;
  mean_mrr: number;
  mean_map: number;
  used_tech: string[];
  model_name: string | null;
  rewriting_model: string | null;
};

export type EvaluationSummary = {
  run_id: string;
  summary: GenerationSummary | RetrievalSummary;
};

export type ApiResponse<T> = {
  data: T | null;
  message: string;
  status: number;
};

export type RetrievalQueryItem = {
  query: string;
  ground_truth_answer: string;
  true_relevant_ids: string[];
  retrieved_ids: string[];
  metrics: {
    hit_rate: number;
    precision: number;
    recall: number;
    mrr: number;
    map: number;
  };
};

export type GenerationQueryItem = {
  dataset_index: number;
  query: string;
  ground_truth_answer: string;
  generated_answer: string;
  evaluation: {
    correctness: { score: number; reason: string };
    faithfulness: { score: number; reason: string };
    completeness: { score: number; reason: string };
    answerability: { score: number; reason: string };
  };
  scores: {
    correctness: number;
    faithfulness: number;
    completeness: number;
    answerability: number;
  };
  top_chunk: number | null;
  evaluation_model: string | null;
};

export type PerQueryEvaluation = RetrievalQueryItem | GenerationQueryItem;

export type PaginatedReportResponse = {
  report_key: string;
  report_for: string;
  total: number;
  offset: number;
  limit: number;
  items: PerQueryEvaluation[];
};

export const categories = [
  {
    slug: "retrieval",
    label: "Retrieval",
    apiCategory: "Retrieval",
    description: "Compare retrieval effectiveness metrics across runs.",
  },
  {
    slug: "embedding",
    label: "Embedding Models",
    apiCategory: "Embedding",
    description: "Compare retrieval metrics across embedding configurations.",
  },
  {
    slug: "generation",
    label: "Generation",
    apiCategory: "Generation",
    description: "Answer quality scores across generation runs.",
  },
] as const;

export const retrievalMetrics = [
  { key: "mean_hit_rate", label: "Hit rate" },
  { key: "mean_precision", label: "Precision" },
  { key: "mean_recall", label: "Recall" },
  { key: "mean_mrr", label: "MRR" },
  { key: "mean_map", label: "MAP" },
] as const;

export const selectedRetrievalReport = "Retrieval Report Vec Trg Rewritten";
export const selectedEmbeddingModel = "BAAI:bge-small-en-v1.5";

export type EvaluationCategory = (typeof categories)[number];

export function isGenerationSummary(
  summary: GenerationSummary | RetrievalSummary,
): summary is GenerationSummary {
  return "average_scores" in summary;
}

export function formatScore(score: number) {
  return `${(score * 100).toFixed(1)}%`;
}

export async function fetchEvaluationReports(
  category: EvaluationCategory,
  signal: AbortSignal,
): Promise<EvaluationSummary[]> {
  const response = await fetch(
    `/api/eval/summary/${category.apiCategory}`,
    { cache: "force-cache", signal },
  );
  const result = (await response.json()) as ApiResponse<
    EvaluationSummary[]
  > & { detail?: string };

  if (!response.ok || !result.data) {
    throw new Error(
      result.detail ??
        `Unable to load ${category.label.toLowerCase()} evaluations.`,
    );
  }

  return result.data;
}
