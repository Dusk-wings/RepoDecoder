import httpx
from uuid import UUID

from app.errors.github_error import GitHubResponseError, GitHubConnectionError
from app.errors.server_error import ServerError
from app.errors.not_found_error import NotFoundError
from app.errors.http_error import HTTPError

from app.core.config import env_config

from app.models.user_repo import UserRepo
from app.models.repository import Repository, RepoStatus

from sqlalchemy.future import select
from sqlalchemy import insert, func
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

public_repo = [
    {
        "repo_full_name": "Dusk-wings/testing-system",
        "repo_url": "https://github.com/Dusk-wings/testing-system",
        "description": "A project that is created for learning testing, in Express, React.js application using Jest, SuperTest and React Testing Library ",
    }
]


class WorkflowService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_user_repo(self, user_id: UUID) -> dict:
        stmt = (
            select(
                Repository.repo_id,
                Repository.repo_url,
                Repository.status,
                Repository.repo_name,
                Repository.repo_full_name,
            )
            .join(UserRepo, UserRepo.repo_id == Repository.repo_id)
            .where(
                UserRepo.user_id == user_id,
                UserRepo.is_deleted.is_(False),
            )
            .order_by(UserRepo.created_at)
        )
        try:
            response = await self.db.execute(stmt)
            user_repos = response.mappings().all()

            return {
                "success": True,
                "status": 200,
                "message": "ROOM CREATED",
                "data": list(user_repos),
            }

        except SQLAlchemyError:
            raise ServerError(message="INTERNAL SERVER ERROR")

    def get_public_repos(self):
        return {
            "success": True,
            "status": 200,
            "message": "PUBLIC REPOS",
            "data": public_repo,
        }

    async def associate_existing_repo(
        self, user_id: UUID, repo_url: str, is_anonymous: bool
    ) -> dict | None:
        normalized_url = repo_url.rstrip("/")
        if is_anonymous and normalized_url not in {
            repo["repo_url"].rstrip("/") for repo in public_repo
        }:
            raise HTTPError(
                status=403,
                message="ANONYMOUS USERS CAN ONLY ADD AVAILABLE PUBLIC REPOSITORIES",
            )

        stmt = select(Repository.status, Repository.repo_id).where(
            Repository.repo_url == normalized_url
        )
        try:
            response = await self.db.execute(stmt)
            repo_data = response.one_or_none()

            if not repo_data:
                return None

            if is_anonymous and repo_data.status != RepoStatus.completed:
                raise HTTPError(
                    status=422,
                    message="ANONYMOUS USERS CAN ONLY ADD COMPLETED PUBLIC REPOSITORIES",
                )

            if repo_data.status == RepoStatus.failed:
                raise HTTPError(status=422, message="THE REPO INGESTION FAILED")

            existing_association = await self.db.scalar(
                select(UserRepo.user_repo_id).where(
                    UserRepo.user_id == user_id,
                    UserRepo.repo_id == repo_data.repo_id,
                    UserRepo.is_deleted.is_(False),
                )
            )
            if existing_association:
                return {
                    "success": True,
                    "message": "REPOSITORY ALREADY ASSOCIATED",
                    "status": 200,
                }

            if is_anonymous:
                repo_count = await self.db.scalar(
                    select(func.count())
                    .select_from(UserRepo)
                    .where(
                        UserRepo.user_id == user_id,
                        UserRepo.is_deleted.is_(False),
                    )
                )
                if (repo_count or 0) >= 2:
                    raise HTTPError(
                        status=403,
                        message="ANONYMOUS USERS CAN ASSOCIATE UP TO 2 REPOSITORIES",
                    )

            result = await self.db.execute(
                insert(UserRepo)
                .values(user_id=user_id, repo_id=repo_data.repo_id)
                .returning(UserRepo.user_repo_id)
            )
            user_repo_id = result.scalar_one_or_none()
            await self.db.commit()

            if not user_repo_id:
                raise ServerError(message="UNABLE TO ASSOCIATE THE REPOSITORY")

            return {
                "success": True,
                "message": "USER ASSOCIATED WITH THE REPO",
                "status": 201 if repo_data.status == RepoStatus.completed else 202,
            }

        except SQLAlchemyError:
            await self.db.rollback()
            raise ServerError(message="INTERNAL SERVER ERROR")

    async def save_anon_workflow_request(self, user_id: UUID, repo_url: str):
        response = await self.associate_existing_repo(
            user_id=user_id, repo_url=repo_url, is_anonymous=True
        )
        if response is None:
            raise NotFoundError(message="REPO REQUESTED DOES NOT EXIST")
        return response

    async def start_ingest_service(self, github_url: str, user_id: UUID) -> dict:
        try:
            github_user = env_config.GITHUB_USER
            github_repo = env_config.GITHUB_REPO
            github_token = env_config.GITHUB_TOKEN

            url = f"https://api.github.com/repos/{github_user}/{github_repo}/dispatches"
            headers = {
                "Authorization": f"Bearer {github_token}",
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
            }
            payload = {
                "event_type": "start-ingest",
                "client_payload": {"github_url": github_url, "user_id": str(user_id)},
            }

            async with httpx.AsyncClient() as client:
                response = await client.post(url=url, json=payload, headers=headers)
                response.raise_for_status()

        except httpx.HTTPStatusError as exc:
            try:
                detail = (
                    exc.response.json()
                    if exc.response.content
                    else "FAILED TO TRIGGER REQUEST TO GITHUB"
                )
            except ValueError:
                detail = "FAILED TO TRIGGER REQUEST TO GITHUB"

            raise GitHubResponseError(
                status_code=exc.response.status_code,
                message=detail,
            )
        except httpx.RequestError as exc:
            # status 503
            raise GitHubConnectionError(
                message=f"UNABLE TO CONNECT TO THE GITHUB, SERVICE UNAVAILABLE, SERVER ERROR",
            )

        return {
            "success": True,
            "message": "INGEST PIPELINE TRIGGERED SUCCESSFULLY",
            "status": response.status_code,
        }

    