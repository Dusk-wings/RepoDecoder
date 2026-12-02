from fastapi import APIRouter, Depends, HTTPException, status, Path
from typing import Annotated
import asyncio

from app.schemas.user import UserDetails
from app.schemas.response import StandardResponse
from app.schemas.evaluation_matrix import SummaryResponse

from app.api.deps import get_current_user
from app.core.db import get_database
from app.services.evaluation_matirx_service import (
    EvaluationReport,
    ReportFor,
    PaginatedPerQueryResponse,
)

router = APIRouter(prefix="/eval", tags=["Evaluation Reports"])


def get_evaluation_service() -> EvaluationReport:
    return EvaluationReport()


UserDepends = Annotated[UserDetails, Depends(get_current_user)]
EvalService = Annotated[EvaluationReport, Depends(get_evaluation_service)]


@router.get(
    "/summary/{report_for}", response_model=StandardResponse[list[SummaryResponse]]
)
async def get_summary(report_for: ReportFor, eval_service: EvalService):
    data = await asyncio.to_thread(eval_service.read_summary, report_for)

    return {
        "status": 200,
        "message": f"RETRIVED SUMMARY FOR {report_for.upper()}",
        "data": data,
    }


@router.get(
    "/report/{report_for}/{report_id}/{page}",
    response_model=StandardResponse[PaginatedPerQueryResponse],
)
async def read_report(
    report_for: ReportFor,
    report_id: str,
    page: Annotated[int, Path(ge=1)],
    eval_service: EvalService,
):
    limit = 10
    offset = (page - 1) * limit

    if report_id not in eval_service.get_reports(report_for):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="THE REPORT DOES NOT EXIST"
        )

    data = await asyncio.to_thread(
        eval_service.read_per_query_results,
        report_key=report_id,
        report_for=report_for,
        offset=offset,
        limit=limit,
    )

    return {
        "status": 200,
        "message": f"REPORT DATA FETCHED FOR {report_id} PAGE {page}",
        "data": data,
    }


@router.get("/{report_for}", response_model=StandardResponse[list[str]])
async def get_reports(report_for: ReportFor, eval_service: EvalService):
    data = eval_service.get_reports(report_for)

    return {
        "status": 200,
        "message": f"FETCHED ALL REPORTS FRO {report_for}",
        "data": data,
    }
