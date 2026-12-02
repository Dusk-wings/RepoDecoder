from pathlib import Path
import ijson
from enum import Enum
from typing import Any

from app.errors.http_error import HTTPError
from app.schemas.evaluation_matrix import (
    RetrievalQueryItem,
    GenerationQueryItem,
    PaginatedPerQueryResponse,
    RetrievalSummary,
    GenerationSummary,
    SummaryResponse,
)

REPORTS = {
    # Generation Reprots
    "Generation Report Gemini": "tests/evaluation/reports/generation_evaluation_report_2.json",
    "Generation Report GPT-OSS-20B": "tests/evaluation/reports/generation_evaluation_report_1.json",
    # Retrieval Reports
    "Retrieval Report Vec Trg Rerank Rewritten": "tests/evaluation/reports/retrieval_eval_report_vec_trg_rewritten_rerank.json",
    # "Retrieval Report Vec Trg Rewritten": "tests/evaluation/reports/retrieval_eval_vec_trg_rewrite_final.json",
    "Retrieval Report Vec Trg Rewritten": "tests/evaluation/reports/retrieval_eval_vec_trg_rewrite_user_query_final.json",
    "Retrieval Report Vec Trg User Query": "tests/evaluation/reports/retrieval_eval_vec_trg_user_query_final.json",
    "Retrieval Report Vec Trg Rerank": "tests/evaluation/reports/vec_trg_rerank/retrieval_eval_report_vec_trg_rerank.json",
    "Retrieval Report Vec Rewritten": "tests/evaluation/reports/vec_ai_query/retrieval_eval_report_vec_rewritten.json",
    "Retrieval Report Vec": "tests/evaluation/reports/general/retrieval_eval_report_vec.json",
    "Retrieval Report Trg": "tests/evaluation/reports/general/retrieval_eval_report_trigram.json",
    # Embedding Model Change
    "snowflake:snowflake-arctic-embed-xs": "tests/evaluation/reports/vec_model_change/retrieval_eval_report_vec_384SNOW.json",
    "jinaai:jina-embeddings-v2-small-en": "tests/evaluation/reports/vec_model_change/retrieval_eval_report_vec_512.json",
    "nomic-ai:nomic-embed-text-v1.5-Q": "tests/evaluation/reports/vec_model_change/retrieval_eval_report_vec_768.json",
    "BAAI:bge-base-en-v1.5": "tests/evaluation/reports/vec_model_change/retrieval_eval_report_vec_768BAAI.json",
    "BAAI:bge-small-en-v1.5": "tests/evaluation/reports/general/retrieval_eval_report_vec.json",
}


class ReportFor(str, Enum):
    GENERATION = "Generation"
    RETRIEVAL = "Retrieval"
    EMBEDDING = "Embedding"


class EvaluationReport:
    def __init__(self) -> None:
        self.BASE_DIR = Path(__file__).resolve().parent.parent.parent

    def _matches_category(self, report_key: str, report_for: ReportFor) -> bool:
        target = report_for.value
        if report_for in (ReportFor.GENERATION, ReportFor.RETRIEVAL):
            return target in report_key
        # EMBEDDING: reports that don't match Generation or Retrieval
        return (
            ReportFor.GENERATION.value not in report_key
            and ReportFor.RETRIEVAL.value not in report_key
        )

    def _resolve_report_path(
        self, report_key: str, report_for: ReportFor | None = None
    ) -> Path:
        if report_key not in REPORTS:
            raise HTTPError(status=404, message=f"Unknown report '{report_key}'")

        if report_for is not None and not self._matches_category(
            report_key, report_for
        ):
            raise HTTPError(
                status=404,
                message=f"Report '{report_key}' does not belong to {report_for.value}",
            )

        file_path = (self.BASE_DIR / REPORTS[report_key]).resolve()
        if not file_path.is_file():
            raise HTTPError(status=404, message="REQUESTED REPORT DOES NOT EXIST")
        return file_path

    def _validate_summary(
        self, raw_summary: dict[str, Any], report_for: ReportFor
    ) -> RetrievalSummary | GenerationSummary:
        if report_for == ReportFor.RETRIEVAL or report_for == ReportFor.EMBEDDING:
            return RetrievalSummary.model_validate(raw_summary)
        if report_for == ReportFor.GENERATION:
            return GenerationSummary.model_validate(raw_summary)
        raise ValueError(f"Unsupported summary schema for {report_for.value}")

    def _infer_report_for(self, report_key: str) -> ReportFor:
        if ReportFor.GENERATION.value in report_key:
            return ReportFor.GENERATION
        if ReportFor.RETRIEVAL.value in report_key:
            return ReportFor.RETRIEVAL
        return ReportFor.EMBEDDING

    def read_single_summary(
        self, report_key: str, report_for: ReportFor | None = None
    ) -> SummaryResponse | None:
        resolved_type = report_for or self._infer_report_for(report_key)
        file_path = self._resolve_report_path(report_key, report_for)
        run_id: str = report_key

        with file_path.open("rb") as f:
            summary_pairs = list(ijson.kvitems(f, "summary"))

        if not summary_pairs:
            return None

        raw_summary = dict(summary_pairs)
        validated_summary = self._validate_summary(raw_summary, resolved_type)

        return SummaryResponse(
            run_id=run_id,
            summary=validated_summary,
        )

    def read_summary(self, report_for: ReportFor) -> list[SummaryResponse]:
        summaries: list[SummaryResponse] = []
        for report_key in REPORTS:
            if self._matches_category(report_key, report_for):
                item = self.read_single_summary(report_key, report_for)
                if item is not None:
                    summaries.append(item)
        return summaries

    def _validate_item(self, raw_item: dict, report_for: ReportFor):
        if report_for == ReportFor.RETRIEVAL or report_for == ReportFor.EMBEDDING:
            return RetrievalQueryItem.model_validate(raw_item)
        if report_for == ReportFor.GENERATION:
            return GenerationQueryItem.model_validate(raw_item)
        
        raise ValueError(f"Unsupported item schema for {report_for.value}")

    def read_per_query_results(
        self,
        report_key: str,
        report_for: ReportFor,
        offset: int = 0,
        limit: int = 20,
    ) -> PaginatedPerQueryResponse:
        file_path = self._resolve_report_path(report_key)
        page_items = []
        total = 0

        with file_path.open("rb") as f:
            for idx, item in enumerate(ijson.items(f, "per_query_results.item")):
                total = idx + 1
                if offset <= idx < offset + limit:
                    page_items.append(self._validate_item(item, report_for))

        # print(page_items)

        return PaginatedPerQueryResponse(
            report_key=report_key,
            report_for=report_for.value,
            total=total,
            offset=offset,
            limit=limit,
            items=page_items,
        )
    
    def get_reports(self, report_for: ReportFor | None = None) -> list[str]:
        if not report_for:
            return list(REPORTS.keys())
        else:
            if report_for == "Generation" or report_for == "Retrieval":
                titles = []
                for report in REPORTS:
                    if report_for in report:
                        titles.append(report)

                return titles
            elif report_for == "Embedding":
                titles = []
                for report in REPORTS:
                    if (
                        ReportFor.GENERATION not in report
                        and ReportFor.RETRIEVAL not in report
                    ):
                        titles.append(report)

                return titles
            else:
                raise HTTPError(status=400, message="PROVIDE A VALIDE REPORT")
