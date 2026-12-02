import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "RepoDecoder - Evaluation",
  description:
    "Explore RepoDecoder evaluation reports for retrieval and generation, with performance comparisons, metrics, and per-query results.",
};

export default function EvaluationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
