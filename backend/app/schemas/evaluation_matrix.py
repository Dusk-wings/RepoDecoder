from pydantic import BaseModel, Field

class RetrievalMetrics(BaseModel):
    hit_rate: float
    precision: float
    recall: float
    mrr: float
    map: float

class RetrievalQueryItem(BaseModel):
    query: str
    ground_truth_answer: str
    true_relevant_ids: list[str] = []
    retrieved_ids: list[str] = []
    metrics: RetrievalMetrics

class MetricDetail(BaseModel):
    score: float
    reason: str

class GenerationEvaluation(BaseModel):
    correctness: MetricDetail
    faithfulness: MetricDetail
    completeness: MetricDetail
    answerability: MetricDetail

class GenerationScores(BaseModel):
    correctness: float
    faithfulness: float
    completeness: float
    answerability: float

class GenerationQueryItem(BaseModel):
    dataset_index: int
    query: str
    ground_truth_answer: str
    generated_answer: str
    evaluation: GenerationEvaluation
    scores: GenerationScores
    top_chunk: int | None = None
    evaluation_model: str | None = None

class PaginatedPerQueryResponse(BaseModel):
    report_key: str
    report_for: str
    total: int
    offset: int
    limit: int
    items: list[RetrievalQueryItem | GenerationQueryItem]

class RetrievalSummary(BaseModel):
    used_tech: list[str] = Field(default_factory=list)
    model_name: str | None = None
    rewriting_model: str | None = None
    total_queries: int
    top_k: int
    mean_hit_rate: float
    mean_precision: float
    mean_recall: float
    mean_mrr: float
    mean_map: float

class GenerationAverageScores(BaseModel):
    correctness: float
    faithfulness: float
    completeness: float
    answerability: float


class GenerationSummary(BaseModel):
    total_queries: int
    scored_queries: int
    average_scores: GenerationAverageScores
    evaluation_model: str | None = None

class SummaryResponse(BaseModel):
    run_id: str
    summary: GenerationSummary | RetrievalSummary