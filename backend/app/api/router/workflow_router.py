from fastapi import APIRouter, Depends, Body, Path, HTTPException, status

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_database
from app.services.workflow_service import WorkflowService
from app.schemas.response import StandardResponse
from app.schemas.user import UserDetails
from app.api.deps import get_current_user
from app.errors.not_found_error import NotFoundError

from pydantic import BaseModel
from typing import Annotated
from uuid import UUID

router = APIRouter(prefix="/workflow", tags=["Workflow"])


class WorkSpaceInput(BaseModel):
    github_url: str


class DefaultRepo(BaseModel):
    repo_full_name: str
    repo_url: str
    description: str


class UserRepoResponse(BaseModel):
    repo_id: UUID
    repo_url: str
    status: str
    repo_name: str
    repo_full_name: str


db_depends = Annotated[AsyncSession, Depends(get_database)]


def get_workflow_service(db: db_depends):
    return WorkflowService(db)


@router.post("/add-repo-user", response_model=StandardResponse[None])
async def start_workflow(
    user: Annotated[UserDetails, Depends(get_current_user)],
    body: Annotated[WorkSpaceInput, Body()],
    workflow: Annotated[WorkflowService, Depends(get_workflow_service)],
):
    # print(f"------------USER-----------\n{user}\n\n")
    repo_url = body.github_url.strip().rstrip("/")
    response = await workflow.associate_existing_repo(
        user_id=user.user_id,
        repo_url=repo_url,
        is_anonymous=user.is_anonymous,
    )

    if response is None and user.is_anonymous:
        raise NotFoundError(
            message="ANONYMOUS USERS CAN ONLY ADD AVAILABLE PUBLIC REPOSITORIES"
        )

    if response is None:
        response = await workflow.start_ingest_service(
            github_url=repo_url, user_id=user.user_id
        )
    elif not user.is_anonymous and response.get("success") == True:
        response = await workflow.start_ingest_service(
            github_url=repo_url, user_id=user.user_id
        )

    if response.get("success") == True:
        return {
            "status": response.get("status"),
            "message": response.get("message"),
            "data": None,
        }


@router.get("/public-repos", response_model=StandardResponse[list[DefaultRepo]])
async def get_public_repos(
    workflow: Annotated[WorkflowService, Depends(get_workflow_service)],
):
    response = workflow.get_public_repos()

    if response.get("success") == True:
        return {
            "status": response.get("status"),
            "message": response.get("message"),
            "data": response.get("data"),
        }


@router.get("/user-repo", response_model=StandardResponse[list[UserRepoResponse]])
@router.get("/user-repos", response_model=StandardResponse[list[UserRepoResponse]])
async def get_user_repos(
    user: Annotated[UserDetails, Depends(get_current_user)],
    workflow: Annotated[WorkflowService, Depends(get_workflow_service)],
):
    response = await workflow.get_user_repo(user_id=user.user_id)

    if response.get("success") == True:
        return {
            "status": response.get("status"),
            "message": response.get("message"),
            "data": response.get("data"),
        }


@router.delete("/delete-repo/{repo_id}", response_model=StandardResponse[None])
async def delete_user_repo(
    user: Annotated[UserDetails, Depends(get_current_user)],
    repo_id: Annotated[UUID, Path()],
    workflow: Annotated[WorkflowService, Depends(get_workflow_service)],
):
    if user.is_anonymous:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="NOT ALLOWED TO DELETE REPO, LOGIN TO DO SO",
        )

    response = await workflow.delete_repo(user_id=user.user_id, repo_id=repo_id)

    if response.get("success") == True:
        return {
            "status": response.get("status"),
            "message": response.get("message"),
            "data": None,
        }
