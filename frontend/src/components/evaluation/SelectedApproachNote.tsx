import { CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  selectedEmbeddingModel,
  selectedRetrievalReport,
} from "./evaluation-data";

export function SelectedApproachNote({
  category,
}: {
  category: "retrieval" | "embedding";
}) {
  const isRetrieval = category === "retrieval";
  const selectedName = isRetrieval
    ? selectedRetrievalReport
    : selectedEmbeddingModel;

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardContent className="flex gap-3 py-4">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Selected {isRetrieval ? "retrieval strategy" : "embedding model"}
          </p>
          <p className="font-medium break-words [overflow-wrap:anywhere]">
            {selectedName}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {isRetrieval
              ? "Selected for the best retrieval quality achieved so far without the extra compute cost of a reranking model on the Render server. The original query is rewritten for both vector and trigram retrieval, while the original query is retained for answer generation."
              : "Selected for its strong retrieval quality at a compact 67 MB FastEmbed model size. It offers a favorable quality-to-size tradeoff compared with larger models, including higher-dimensional alternatives that are roughly two to three times its size."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
